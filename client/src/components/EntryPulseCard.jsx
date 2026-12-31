import React, { useEffect, useState } from 'react';
import X from 'lucide-react/dist/esm/icons/x';
import { DEFAULT_2027_BASELINES, ELECTIONS_2027 } from '../data/elections2027';
import { getPartyFlag } from '../utils/party_utils';
import { api } from '../api/client';
import { getCachedBootstrap, loadBootstrapOnce, updateBootstrapMeters } from '../utils/bootstrapCache';
import { useLanguage } from '../context/LanguageContext';
import yogiImg from '../assets/leaders/yogi-adityanath.jpg';
import akhileshImg from '../assets/leaders/akhilesh-yadav.jpg';

const STORAGE_KEY = 'opinar_entry_pulse_v1';
const VARIANT_KEY = 'opinar_entry_pulse_variant';
const TALLIES_KEY = 'opinar_entry_pulse_tallies';
const DISMISS_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

function getVoterToken() {
  try {
    let tok = localStorage.getItem('opinar_voter_token');
    if (!tok) {
      tok = `v_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
      localStorage.setItem('opinar_voter_token', tok);
    }
    return tok;
  } catch {
    return `v_${Math.random().toString(36).slice(2)}`;
  }
}

function buildLocalMeter(leftVotes, rightVotes) {
  const left = Math.max(0, Number(leftVotes) || 0);
  const right = Math.max(0, Number(rightVotes) || 0);
  const total = left + right;
  const leftPct = total > 0 ? Math.round((left / total) * 100) : 50;
  const rightPct = total > 0 ? 100 - leftPct : 50;
  const diffRatio = total > 0 ? (right - left) / total : 0;
  const needleValue = total > 0
    ? Math.max(-100, Math.min(100, Math.round(diffRatio * 240)))
    : 0;
  return { left, right, total, leftPct, rightPct, needleValue };
}

function getOrAssignVariant() {
  try {
    const existing = localStorage.getItem(VARIANT_KEY);
    if (existing === 'candidate_vs_candidate' || existing === 'bjp_vs_sp') {
      return existing;
    }
    const picked = Math.random() < 0.5 ? 'candidate_vs_candidate' : 'bjp_vs_sp';
    localStorage.setItem(VARIANT_KEY, picked);
    return picked;
  } catch {
    return 'candidate_vs_candidate';
  }
}

function shouldShowOverlay() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return true;
    const saved = JSON.parse(raw);
    if (!saved || typeof saved !== 'object') return true;
    if (saved.hasVoted) return false;
    if (saved.dismissedAt) {
      const elapsed = Date.now() - Date.parse(saved.dismissedAt);
      if (Number.isFinite(elapsed) && elapsed < DISMISS_TTL_MS) return false;
    }
    return true;
  } catch {
    return false;
  }
}

function persistState(payload) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage restrictions in private browsing
  }
}

function recordVariantTally(variant, choiceKey) {
  try {
    const raw = localStorage.getItem(TALLIES_KEY);
    const all = raw ? JSON.parse(raw) : {};
    const bucket = all[variant] && typeof all[variant] === 'object' ? all[variant] : {};
    bucket[choiceKey] = (Number(bucket[choiceKey]) || 0) + 1;
    all[variant] = bucket;
    localStorage.setItem(TALLIES_KEY, JSON.stringify(all));
    return bucket;
  } catch {
    return { [choiceKey]: 1 };
  }
}

export default function EntryPulseCard() {
  const { t } = useLanguage();
  const [mounted, setMounted] = useState(() => shouldShowOverlay());
  const [variant] = useState(() => getOrAssignVariant());
  const [fadingOut, setFadingOut] = useState(false);
  const [hoverSide, setHoverSide] = useState(null); // 'left' | 'right' | null
  const [choice, setChoice] = useState(null); // 'candidate_a' | 'candidate_b' | 'bjp' | 'sp' | null
  const [targetAngle, setTargetAngle] = useState(0);

  const pollKey = `entry_${variant}`;
  const baseline = DEFAULT_2027_BASELINES[pollKey] || { left: 6280, right: 4170 };
  const [meter, setMeter] = useState(() => buildLocalMeter(baseline.left, baseline.right));
  const matchup = ELECTIONS_2027[0];
  const isPartyVariant = variant === 'bjp_vs_sp';

  useEffect(() => {
    if (!mounted) return;
    let active = true;
    const cachedMeter = getCachedBootstrap()?.live2027Meters?.[pollKey];
    if (cachedMeter && typeof cachedMeter === 'object') {
      setMeter(cachedMeter);
    }
    const onBootstrap = (e) => {
      const m = e?.detail?.live2027Meters?.[pollKey];
      if (active && m && typeof m === 'object') setMeter(m);
    };
    window.addEventListener('opinar-bootstrap-loaded', onBootstrap);

    // On /live-2027/:state, /api/live-state already returns meters in one batched request
    const onLiveStateRoute = typeof window !== 'undefined' && /^\/live-2027\/[^/]+\/?$/.test(window.location.pathname);
    if (!onLiveStateRoute) {
      loadBootstrapOnce()
        .then((boot) => {
          if (!active) return;
          const serverMeter = boot?.live2027Meters?.[pollKey];
          if (serverMeter && typeof serverMeter === 'object') {
            setMeter(serverMeter);
          }
        })
        .catch(() => {
          // Fallback to local tally if API is unavailable
        });
    }
    return () => {
      active = false;
      window.removeEventListener('opinar-bootstrap-loaded', onBootstrap);
    };
  }, [mounted, pollKey]);

  const leftOption = isPartyVariant
    ? {
        key: 'bjp',
        name: 'BJP',
        imageUrl: getPartyFlag('BJP'),
        isLogo: true
      }
    : {
        key: 'candidate_a',
        name: matchup?.incumbent?.name || 'Yogi Adityanath',
        imageUrl: matchup?.incumbent?.imageUrl || yogiImg,
        isLogo: false
      };

  const rightOption = isPartyVariant
    ? {
        key: 'sp',
        name: 'SP',
        imageUrl: getPartyFlag('SP'),
        isLogo: true
      }
    : {
        key: 'candidate_b',
        name: matchup?.lop?.name || 'Akhilesh Yadav',
        imageUrl: matchup?.lop?.imageUrl || akhileshImg,
        isLogo: false
      };

  const handleDismiss = () => {
    if (!choice) {
      persistState({
        variant,
        hasVoted: false,
        choice: null,
        dismissedAt: new Date().toISOString()
      });
    }
    setFadingOut(true);
    setTimeout(() => setMounted(false), 420);
  };

  useEffect(() => {
    if (!mounted) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') handleDismiss();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleVote = (optionKey) => {
    if (choice) return;
    const side = optionKey === leftOption.key ? 'left' : 'right';
    setChoice(optionKey);

    // Local fallback tally + immediate optimistic meter shift
    recordVariantTally(variant, optionKey);
    const baseLeft = Math.max(baseline.left, Number(meter?.left) || 0);
    const baseRight = Math.max(baseline.right, Number(meter?.right) || 0);
    const optimistic = buildLocalMeter(
      baseLeft + (side === 'left' ? 1 : 0),
      baseRight + (side === 'right' ? 1 : 0)
    );
    setMeter(optimistic);
    setTargetAngle(Math.round((optimistic.needleValue / 100) * 85));

    persistState({
      variant,
      hasVoted: true,
      choice: optionKey,
      dismissedAt: new Date().toISOString()
    });

    // Persist to Firestore via /api/live-2027/pulse-meters/vote (1 vote forever per browser)
    api.voteLive2027PulseMeter({
      pollKey,
      side,
      voterToken: getVoterToken()
    })
      .then((res) => {
        const serverMeter = res?.meter;
        if (serverMeter && typeof serverMeter === 'object' && serverMeter.total > 0) {
          setMeter(serverMeter);
          setTargetAngle(Math.round((serverMeter.needleValue / 100) * 85));
          updateBootstrapMeters(pollKey, serverMeter);
        }
      })
      .catch(() => {
        // Keep optimistic local meter
      });

    // Wait 3.5s after needle shift so user clearly sees the bent meter & percentages
    setTimeout(() => {
      setFadingOut(true);
      setTimeout(() => setMounted(false), 420);
    }, 3500);
  };

  if (!mounted) return null;

  const chosenSide = choice
    ? (choice === leftOption.key ? 'left' : 'right')
    : null;
  const displayLeftPct = meter && typeof meter.leftPct === 'number'
    ? meter.leftPct
    : chosenSide === 'left'
    ? 100
    : chosenSide === 'right'
    ? 0
    : 50;
  const displayRightPct = meter && typeof meter.rightPct === 'number'
    ? meter.rightPct
    : 100 - displayLeftPct;

  const needleAngle = choice
    ? targetAngle
    : hoverSide === 'left'
    ? -14
    : hoverSide === 'right'
    ? 14
    : 0;

  return (
    <div
      className="entry-pulse-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Entry Pulse"
      style={{
        opacity: fadingOut ? 0 : 1,
        pointerEvents: fadingOut ? 'none' : 'auto'
      }}
    >
      <div className="entry-pulse-card">
        {/* Subtle Top-Right Close Icon (×) */}
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Close"
          className="entry-pulse-close"
        >
          <X size={20} strokeWidth={2} />
        </button>

        {/* Jigsaw-Style 3-Piece Stage */}
        <div className="entry-pulse-stage">
          {/* LEFT OPTION */}
          <div
            className="entry-pulse-side entry-pulse-left"
            onMouseEnter={() => !choice && setHoverSide('left')}
            onMouseLeave={() => !choice && setHoverSide(null)}
          >
            <div
              className="entry-pulse-avatar"
              style={leftOption.isLogo ? { backgroundColor: '#FFFFFF', padding: '26px', display: 'flex', alignItems: 'center', justifyContent: 'center' } : undefined}
            >
              <img
                src={leftOption.imageUrl}
                alt={leftOption.name}
                decoding="async"
                className={leftOption.isLogo ? 'party-symbol-img' : undefined}
                style={leftOption.isLogo ? { objectFit: 'contain' } : undefined}
              />
            </div>
            <div className="entry-pulse-name">{leftOption.name}</div>
            <button
              type="button"
              disabled={Boolean(choice)}
              onClick={() => handleVote(leftOption.key)}
              className={`entry-pulse-vote-btn ${choice === leftOption.key ? 'is-selected' : ''} ${choice && choice !== leftOption.key ? 'is-locked' : ''}`}
            >
              {t('vote').toUpperCase()}
            </button>
          </div>

          {/* CENTER SEMICIRCULAR PULSE GAUGE */}
          <div className="entry-pulse-meter">
            <svg viewBox="0 0 240 156" className="entry-pulse-svg" aria-hidden="true">
              <path
                d="M 24 120 A 96 96 0 0 1 216 120"
                fill="none"
                stroke={choice ? '#DCD7CC' : '#E7E3DA'}
                strokeWidth="14"
                strokeLinecap="round"
              />
              <line x1="24" y1="120" x2="38" y2="120" stroke="#9A9488" strokeWidth="1.5" opacity={choice ? 1 : 0.45} />
              <line x1="52.1" y1="52.1" x2="62.0" y2="62.0" stroke="#9A9488" strokeWidth="1.5" opacity={choice ? 1 : 0.45} />
              <line x1="120" y1="14" x2="120" y2="32" stroke="#111111" strokeWidth="2.2" opacity={choice ? 1 : 0.4} />
              <line x1="187.9" y1="52.1" x2="178.0" y2="62.0" stroke="#9A9488" strokeWidth="1.5" opacity={choice ? 1 : 0.45} />
              <line x1="216" y1="120" x2="202" y2="120" stroke="#9A9488" strokeWidth="1.5" opacity={choice ? 1 : 0.45} />

              {/* Subtle Scale Reference Marks around the arc */}
              <text x="120" y="9" textAnchor="middle" fontFamily="var(--font-mono)" fontSize="8" fontWeight="600" fill="#737373" opacity={choice ? 1 : 0.45}>50%</text>
              <text x="41" y="45" textAnchor="middle" fontFamily="var(--font-mono)" fontSize="7.5" fontWeight="600" fill="#9A9488" opacity={choice ? 1 : 0.45}>75%</text>
              <text x="199" y="45" textAnchor="middle" fontFamily="var(--font-mono)" fontSize="7.5" fontWeight="600" fill="#9A9488" opacity={choice ? 1 : 0.45}>75%</text>
              <text x="9" y="121" textAnchor="middle" fontFamily="var(--font-mono)" fontSize="6.5" fontWeight="600" fill="#9A9488" opacity={choice ? 1 : 0.45}>100</text>
              <text x="231" y="121" textAnchor="middle" fontFamily="var(--font-mono)" fontSize="6.5" fontWeight="600" fill="#9A9488" opacity={choice ? 1 : 0.45}>100</text>

              <g
                style={{
                  transform: `rotate(${needleAngle}deg)`,
                  transformOrigin: '120px 120px',
                  opacity: choice ? 1 : 0.38,
                  transition: choice
                    ? 'transform 900ms cubic-bezier(0.22, 1.35, 0.36, 1), opacity 240ms ease'
                    : 'transform 260ms ease-out, opacity 240ms ease'
                }}
              >
                <polygon points="114,120 126,120 120,26" fill={choice ? '#DC2626' : '#7A756B'} />
                <circle cx="120" cy="120" r="10.5" fill={choice ? '#111111' : '#7A756B'} />
                <circle cx="120" cy="120" r="4.2" fill={choice ? '#DC2626' : '#E7E3DA'} />
              </g>

              {choice ? (
                <>
                  <text
                    x="31"
                    y="145"
                    textAnchor="middle"
                    fontFamily="var(--font-mono)"
                    fontSize="12.5"
                    fontWeight="800"
                    fill={chosenSide === 'left' ? '#DC2626' : '#525252'}
                  >
                    {`${displayLeftPct}%`}
                  </text>
                  <text
                    x="209"
                    y="145"
                    textAnchor="middle"
                    fontFamily="var(--font-mono)"
                    fontSize="12.5"
                    fontWeight="800"
                    fill={chosenSide === 'right' ? '#DC2626' : '#525252'}
                  >
                    {`${displayRightPct}%`}
                  </text>
                </>
              ) : (
                <text
                  x="120"
                  y="146"
                  textAnchor="middle"
                  fontFamily="var(--font-mono)"
                  fontSize="9.5"
                  fontWeight="700"
                  fill="#737373"
                  letterSpacing="0.4"
                >
                  {typeof meter?.total === 'number' && meter.total > 0
                    ? `${t('voteToUnlock')} · ${meter.total.toLocaleString()} ${t('voted')}`
                    : t('voteToSeePulse')}
                </text>
              )}
            </svg>
            {choice && typeof meter?.total === 'number' && meter.total > 0 && (
              <div className="entry-pulse-total" aria-live="polite">
                <span className="entry-pulse-total-num">{meter.total.toLocaleString()}</span>
                <span className="entry-pulse-total-label">{meter.total === 1 ? t('voteWord') : t('votesWord')}</span>
              </div>
            )}
          </div>

          {/* RIGHT OPTION */}
          <div
            className="entry-pulse-side entry-pulse-right"
            onMouseEnter={() => !choice && setHoverSide('right')}
            onMouseLeave={() => !choice && setHoverSide(null)}
          >
            <div
              className="entry-pulse-avatar"
              style={rightOption.isLogo ? { backgroundColor: '#FFFFFF', padding: '26px', display: 'flex', alignItems: 'center', justifyContent: 'center' } : undefined}
            >
              <img
                src={rightOption.imageUrl}
                alt={rightOption.name}
                decoding="async"
                className={rightOption.isLogo ? 'party-symbol-img' : undefined}
                style={rightOption.isLogo ? { objectFit: 'contain' } : undefined}
              />
            </div>
            <div className="entry-pulse-name">{rightOption.name}</div>
            <button
              type="button"
              disabled={Boolean(choice)}
              onClick={() => handleVote(rightOption.key)}
              className={`entry-pulse-vote-btn ${choice === rightOption.key ? 'is-selected' : ''} ${choice && choice !== rightOption.key ? 'is-locked' : ''}`}
            >
              {t('vote').toUpperCase()}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
