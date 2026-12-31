import React, { useState, useEffect, useRef, useCallback } from 'react';
import { DEFAULT_2027_BASELINES, ELECTIONS_2027 } from '../data/elections2027';
import RedSentimentMeter from './RedSentimentMeter';
import { api } from '../api/client';
import { getCachedBootstrap, loadBootstrapOnce, updateBootstrapMeters } from '../utils/bootstrapCache';
import { useLanguage } from '../context/LanguageContext';

const STORAGE_KEY = 'opinar_2027_state_votes';
const AUTO_ADVANCE_MS = 5500; // 5.5 seconds between slides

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

function ContenderPortrait({ contender, hasVotedState, isSelected, onVote, t }) {
  const initials = contender.name
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <div className="ec27-contender">
      <div className="ec27-portrait-frame">
        {contender.imageUrl ? (
          <img
            src={contender.imageUrl}
            alt={contender.name}
            className="ec27-portrait-img"
            loading="eager"
            decoding="async"
          />
        ) : (
          <div className="ec27-portrait-placeholder" aria-hidden="true">
            <span className="ec27-placeholder-initials">{initials}</span>
            <span className="ec27-placeholder-caption">{t('photoSoon')}</span>
          </div>
        )}
      </div>

      <span className="ec27-contender-meta">
        {contender.role} · {contender.party}
      </span>
      <h3 className="ec27-contender-name">{contender.name}</h3>

      <button
        type="button"
        disabled={hasVotedState}
        onClick={onVote}
        className={`ec27-vote-btn ${
          isSelected
            ? 'is-selected'
            : hasVotedState
            ? 'is-locked'
            : ''
        }`}
        aria-pressed={isSelected || undefined}
      >
        {isSelected ? t('voteRecorded') : hasVotedState ? t('locked') : t('vote')}
      </button>
    </div>
  );
}

function readParamMeters() {
  if (typeof window === 'undefined') return {};
  const params = new URLSearchParams(window.location.search);
  const globalMeter = params.get('meter');
  const parsed = {};

  ELECTIONS_2027.forEach((item) => {
    const keys = [
      ...(item.urlParamAliases || []),
      `${item.id}_meter`
    ];
    let matchedValue = null;
    for (const k of keys) {
      const val = params.get(k);
      if (val !== null && val.trim() !== '' && !Number.isNaN(Number(val))) {
        matchedValue = Number(val);
        break;
      }
    }
    if (matchedValue !== null) {
      parsed[item.id] = matchedValue;
    } else if (globalMeter !== null && globalMeter.trim() !== '' && !Number.isNaN(Number(globalMeter))) {
      parsed[item.id] = Number(globalMeter);
    }
  });

  return parsed;
}

export default function ElectionCarousel2027({ meterOverride = null }) {
  const { t, stateName } = useLanguage();
  const [activeIndex, setActiveIndex] = useState(0);
  const [votes, setVotes] = useState({});
  const [pulseMeters, setPulseMeters] = useState({});
  const [paramMeters, setParamMeters] = useState({});
  const [announcement, setAnnouncement] = useState('');
  const [isPaused, setIsPaused] = useState(false);
  const [autoResetKey, setAutoResetKey] = useState(0);

  const trackRef = useRef(null);
  const hasInteractedRef = useRef(false);
  const lastSettledRef = useRef(0);
  const pendingScrollTimerRef = useRef(null);
  const rafRef = useRef(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') setVotes(parsed);
      }
    } catch {
      // Ignore storage restrictions in private browsing
    }

    const syncParams = () => setParamMeters(readParamMeters());
    syncParams();
    window.addEventListener('popstate', syncParams);

    let active = true;
    const cachedMeters = getCachedBootstrap()?.live2027Meters;
    if (cachedMeters && typeof cachedMeters === 'object') {
      setPulseMeters(cachedMeters);
    }

    const onBootstrap = (e) => {
      const m = e?.detail?.live2027Meters;
      if (active && m && typeof m === 'object') setPulseMeters(m);
    };
    window.addEventListener('opinar-bootstrap-loaded', onBootstrap);

    loadBootstrapOnce()
      .then((boot) => {
        if (!active) return;
        if (boot?.live2027Meters && typeof boot.live2027Meters === 'object') {
          setPulseMeters(boot.live2027Meters);
        }
      })
      .catch(() => {
        // Fallback to localStorage only
      });

    return () => {
      active = false;
      window.removeEventListener('popstate', syncParams);
      window.removeEventListener('opinar-bootstrap-loaded', onBootstrap);
    };
  }, []);

  const announceSlide = useCallback((idx) => {
    if (!hasInteractedRef.current) return;
    const target = ELECTIONS_2027[idx];
    if (target) {
      setAnnouncement(`Slide ${idx + 1} of ${ELECTIONS_2027.length}: ${target.state} Legislative Assembly`);
    }
  }, []);

  const scrollToSlide = useCallback((targetIdx, isAuto = false) => {
    if (!isAuto) {
      hasInteractedRef.current = true;
      setAutoResetKey((k) => k + 1);
    }
    const clampedIdx = ((targetIdx % ELECTIONS_2027.length) + ELECTIONS_2027.length) % ELECTIONS_2027.length;
    setActiveIndex(clampedIdx);
    if (!isAuto) announceSlide(clampedIdx);
    lastSettledRef.current = clampedIdx;

    const track = trackRef.current;
    if (!track) return;
    const targetChild = track.children[clampedIdx];
    if (!targetChild) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    track.scrollTo({
      left: targetChild.offsetLeft,
      behavior: prefersReduced ? 'auto' : 'smooth'
    });
  }, [announceSlide]);

  // Auto-advance carousel every 5.5s (pauses on hover/focus/touch/hidden tab)
  useEffect(() => {
    if (isPaused || ELECTIONS_2027.length <= 1) return undefined;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return undefined;

    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      scrollToSlide(lastSettledRef.current + 1, true);
    }, AUTO_ADVANCE_MS);

    return () => window.clearInterval(timer);
  }, [isPaused, autoResetKey, scrollToSlide]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    const getNearestIndex = () => {
      const center = track.scrollLeft + track.clientWidth / 2;
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < track.children.length; i += 1) {
        const child = track.children[i];
        const childCenter = child.offsetLeft + child.offsetWidth / 2;
        const dist = Math.abs(childCenter - center);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = i;
        }
      }
      return bestIdx;
    };

    const onScroll = () => {
      if (rafRef.current) return;
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        const nearest = getNearestIndex();
        setActiveIndex((prev) => (prev === nearest ? prev : nearest));
      });

      if (!('onscrollend' in window)) {
        clearTimeout(pendingScrollTimerRef.current);
        pendingScrollTimerRef.current = setTimeout(() => {
          const settled = getNearestIndex();
          if (settled !== lastSettledRef.current) {
            hasInteractedRef.current = true;
            lastSettledRef.current = settled;
            announceSlide(settled);
          }
        }, 120);
      }
    };

    const onScrollEnd = () => {
      const settled = getNearestIndex();
      if (settled !== lastSettledRef.current) {
        hasInteractedRef.current = true;
        lastSettledRef.current = settled;
        announceSlide(settled);
      }
    };

    track.addEventListener('scroll', onScroll, { passive: true });
    if ('onscrollend' in window) {
      track.addEventListener('scrollend', onScrollEnd, { passive: true });
    }

    return () => {
      track.removeEventListener('scroll', onScroll);
      if ('onscrollend' in window) {
        track.removeEventListener('scrollend', onScrollEnd);
      }
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
      if (pendingScrollTimerRef.current) clearTimeout(pendingScrollTimerRef.current);
    };
  }, [announceSlide]);

  const handleVote = (stateId, contenderId) => {
    if (votes[stateId]) return;
    const election = ELECTIONS_2027.find((e) => e.id === stateId);
    if (!election) return;

    const side = contenderId === election.incumbent.id ? 'left' : 'right';
    const pollKey = `state_${stateId}`;
    const updated = { ...votes, [stateId]: contenderId };
    setVotes(updated);
    setAutoResetKey((k) => k + 1); // Give user a full 5.5s to view the unlocked meter
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage errors
    }

    // Optimistic meter update so needle & % marks appear instantaneously
    setPulseMeters((prev) => {
      const baseline = DEFAULT_2027_BASELINES[pollKey] || { left: 5200, right: 3500 };
      const curr = prev[pollKey] || baseline;
      const next = buildLocalMeter(
        Math.max(baseline.left, Number(curr.left) || 0) + (side === 'left' ? 1 : 0),
        Math.max(baseline.right, Number(curr.right) || 0) + (side === 'right' ? 1 : 0)
      );
      return { ...prev, [pollKey]: next };
    });

    api.voteLive2027PulseMeter({
      pollKey,
      side,
      voterToken: getVoterToken()
    })
      .then((res) => {
        if (res?.meter && typeof res.meter === 'object') {
          setPulseMeters((prev) => ({ ...prev, [pollKey]: res.meter }));
          updateBootstrapMeters(pollKey, res.meter);
        }
      })
      .catch(() => {
        // Keep optimistic local meter
      });
  };

  const current = ELECTIONS_2027[activeIndex] || ELECTIONS_2027[0];
  const hasVotedCurrentState = Boolean(votes[current.id]);

  return (
    <section
      id="live-2027"
      className="ec27-section"
      role="region"
      aria-roledescription="carousel"
      aria-label="2027 Assembly Elections Watch"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      onTouchStart={() => setAutoResetKey((k) => k + 1)}
    >
      {/* Header Top Bar */}
      <div className="ec27-header">
        <div>
          <span className="ec27-kicker">
            {t('ec27Kicker')}
          </span>
          <h2 className="ec27-title">
            {`${stateName(current.state)} ${t('legislativeAssembly')}`}
          </h2>
          <p className="ec27-meta">
            {`${current.assemblySeats} ${t('seats')} · ${t('window')}: ${current.expectedWindow} · ${t('termEnds')}: ${current.termEnds}`}
          </p>
        </div>

        <div className="ec27-controls" aria-label="Slide controls">
          <button
            type="button"
            className="ec27-nav-btn"
            aria-label="Previous state election"
            onClick={() => scrollToSlide(activeIndex - 1)}
          >
            ‹
          </button>
          <span className="ec27-counter" aria-live="off">
            {`${activeIndex + 1} / ${ELECTIONS_2027.length}`}
          </span>
          <button
            type="button"
            className="ec27-nav-btn"
            aria-label="Next state election"
            onClick={() => scrollToSlide(activeIndex + 1)}
          >
            ›
          </button>
        </div>
      </div>

      {/* State Quick-Select Pills */}
      <nav className="ec27-pills hide-scroll" aria-label="Choose a 2027 state election">
        {ELECTIONS_2027.map((item, idx) => {
          const isActive = idx === activeIndex;
          const voted = Boolean(votes[item.id]);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => scrollToSlide(idx)}
              aria-current={isActive ? 'true' : undefined}
              className={`ec27-pill ${isActive ? 'is-active' : ''}`}
            >
              <span>{stateName(item.state)}</span>
              {voted && <span className="ec27-pill-dot" aria-label="voted">✓</span>}
            </button>
          );
        })}
      </nav>

      {/* Scroll-Snap Track of All 5 States */}
      <div
        ref={trackRef}
        className="ec27-track hide-scroll"
        tabIndex={0}
        role="group"
        aria-label="State election slides"
      >
        {ELECTIONS_2027.map((election, idx) => {
          const votedContenderId = votes[election.id];
          const hasVotedState = Boolean(votedContenderId);
          const selectedSide = hasVotedState
            ? (votedContenderId === election.incumbent.id ? 'left' : 'right')
            : null;
          const liveMeter = pulseMeters[`state_${election.id}`];
          const leftPct = liveMeter && liveMeter.total > 0
            ? liveMeter.leftPct
            : selectedSide === 'left'
            ? 100
            : selectedSide === 'right'
            ? 0
            : 50;
          const rightPct = liveMeter && liveMeter.total > 0
            ? liveMeter.rightPct
            : 100 - leftPct;
          const meterValue =
            meterOverride && typeof meterOverride === 'object' && meterOverride[election.id] !== undefined
              ? meterOverride[election.id]
              : paramMeters[election.id] !== undefined
              ? paramMeters[election.id]
              : liveMeter && liveMeter.total > 0
              ? liveMeter.needleValue
              : election.defaultMeterValue;

          return (
            <div
              key={election.id}
              role="group"
              aria-roledescription="slide"
              aria-label={`${idx + 1} of ${ELECTIONS_2027.length}: ${election.state}`}
              className="ec27-slide"
            >
              <div className="ec27-stage">
                <div className="ec27-slot-left">
                  <ContenderPortrait
                    contender={election.incumbent}
                    hasVotedState={hasVotedState}
                    isSelected={votedContenderId === election.incumbent.id}
                    onVote={() => handleVote(election.id, election.incumbent.id)}
                    t={t}
                  />
                </div>

                <div className="ec27-slot-center">
                  <RedSentimentMeter
                    value={meterValue}
                    leftLabel={election.incumbent.party}
                    rightLabel={election.lop.party}
                    selectedSide={selectedSide}
                    showPercentages={hasVotedState}
                    leftPct={leftPct}
                    rightPct={rightPct}
                    totalVotes={liveMeter && liveMeter.total > 0 ? liveMeter.total : (hasVotedState ? 1 : 0)}
                  />
                </div>

                <div className="ec27-slot-right">
                  <ContenderPortrait
                    contender={election.lop}
                    hasVotedState={hasVotedState}
                    isSelected={votedContenderId === election.lop.id}
                    onVote={() => handleVote(election.id, election.lop.id)}
                    t={t}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Carousel Pagination Dots */}
      <div className="ec27-dots" role="tablist" aria-label="Choose slide">
        {ELECTIONS_2027.map((item, idx) => {
          const isActive = idx === activeIndex;
          return (
            <button
              key={`dot-${item.id}`}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-label={`Go to ${item.state} (${idx + 1} of ${ELECTIONS_2027.length})`}
              onClick={() => scrollToSlide(idx)}
              className={`ec27-dot ${isActive ? 'is-active' : ''}`}
            />
          );
        })}
      </div>

      {/* Screen-reader live status announcement */}
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      {/* Footer Note */}
      <div className="ec27-footer">
        <span>{`${t('incumbentGovt')}: ${current.incumbentGov}`}</span>
        <span>
          {hasVotedCurrentState
            ? t('ballotRecorded')
            : t('oneVoteNote')}
        </span>
      </div>
    </section>
  );
}
