import React, { useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import LayoutGrid from 'lucide-react/dist/esm/icons/layout-grid';
import List from 'lucide-react/dist/esm/icons/list';
import Search from 'lucide-react/dist/esm/icons/search';
import ChevronDown from 'lucide-react/dist/esm/icons/chevron-down';
import ChevronUp from 'lucide-react/dist/esm/icons/chevron-up';
import { api } from '../api/client';
import { getVibrantPartyColor } from '../utils/party_utils';
import PartyBadge from '../components/PartyBadge';
import RedSentimentMeter from '../components/RedSentimentMeter';
import { DEFAULT_2027_BASELINES, ELECTIONS_2027 } from '../data/elections2027';
import { getCachedBootstrap, hydrateBootstrapMeters, updateBootstrapMeters } from '../utils/bootstrapCache';
import { useLanguage } from '../context/LanguageContext';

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

export default function Live2027State({ stateSlug, onBack, onSelectConstituency }) {
  const { t, stateName: trState } = useLanguage();
  const [stateInfo, setStateInfo] = useState(null);
  const [seats, setSeats] = useState([]);
  const [, setLeaderboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedDistrict, setSelectedDistrict] = useState('All');
  const [districtSearch, setDistrictSearch] = useState('');
  const [isDistrictOpen, setIsDistrictOpen] = useState(false);
  const [filterMode, setFilterMode] = useState('ALL'); // ALL | DECLARED | TBD
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode] = useState('table');
  const [stateVotes, setStateVotes] = useState(() => {
    try {
      const saved = localStorage.getItem('opinar_2027_state_votes');
      const parsed = saved ? JSON.parse(saved) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  });
  const [pulseMeters, setPulseMeters] = useState({});

  useEffect(() => {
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
    return () => {
      active = false;
      window.removeEventListener('opinar-bootstrap-loaded', onBootstrap);
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setSelectedDistrict('All');
    setDistrictSearch('');
    setIsDistrictOpen(false);
    setFilterMode('ALL');
    setSearchQuery('');

    api.getLiveState(stateSlug, 5)
      .then((res) => {
        if (!active) return;
        const { state: stateData, leaderboard, meters } = res || {};
        setStateInfo(stateData?.state || null);
        setSeats(Array.isArray(stateData?.seats) ? stateData.seats : []);
        setLeaderboard(leaderboard || null);
        if (meters && typeof meters === 'object') {
          setPulseMeters(meters);
          hydrateBootstrapMeters(meters);
        }
      })
      .catch(() => {
        if (!active) return;
        setStateInfo(null);
        setSeats([]);
        setLeaderboard(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [stateSlug]);

  const meterMeta = useMemo(() => {
    return ELECTIONS_2027.find((e) => e.id === stateInfo?.id || e.id === stateSlug || e.state.toLowerCase().replace(/\s+/g, '-') === stateSlug) || null;
  }, [stateInfo, stateSlug]);

  const votedContenderId = meterMeta ? stateVotes[meterMeta.id] : null;
  const selectedMeterSide = meterMeta && votedContenderId
    ? (votedContenderId === meterMeta.incumbent.id ? 'left' : votedContenderId === meterMeta.lop.id ? 'right' : null)
    : null;
  const liveMeter = meterMeta ? pulseMeters[`state_${meterMeta.id}`] : null;
  const meterLeftPct = liveMeter && liveMeter.total > 0
    ? liveMeter.leftPct
    : selectedMeterSide === 'left'
    ? 100
    : selectedMeterSide === 'right'
    ? 0
    : 50;
  const meterRightPct = liveMeter && liveMeter.total > 0
    ? liveMeter.rightPct
    : 100 - meterLeftPct;
  const computedMeterValue = meterMeta
    ? (liveMeter && liveMeter.total > 0
        ? liveMeter.needleValue
        : selectedMeterSide === 'left'
        ? -45
        : selectedMeterSide === 'right'
        ? 45
        : meterMeta.defaultMeterValue)
    : 0;

  const handleStateMeterVote = (contenderId) => {
    if (!meterMeta || stateVotes[meterMeta.id]) return;
    const side = contenderId === meterMeta.incumbent.id ? 'left' : 'right';
    const pollKey = `state_${meterMeta.id}`;
    const updated = { ...stateVotes, [meterMeta.id]: contenderId };
    setStateVotes(updated);
    try {
      localStorage.setItem('opinar_2027_state_votes', JSON.stringify(updated));
    } catch {
      // ignore storage errors
    }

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

  const districts = useMemo(() => {
    const counts = {};
    for (const s of seats) {
      const d = s.district || 'Other';
      counts[d] = (counts[d] || 0) + 1;
    }
    return Object.entries(counts).sort((a, b) => a[0].localeCompare(b[0]));
  }, [seats]);

  const filteredDistricts = useMemo(() => {
    const q = districtSearch.trim().toLowerCase();
    if (!q) return districts;
    return districts.filter(([d]) => d.toLowerCase().includes(q));
  }, [districts, districtSearch]);

  const districtScoped = useMemo(() => {
    if (selectedDistrict === 'All') return seats;
    return seats.filter((s) => s.district === selectedDistrict);
  }, [seats, selectedDistrict]);

  const declaredInScope = useMemo(
    () => districtScoped.filter((s) => (s.declaredCount || 0) > 0).length,
    [districtScoped]
  );

  const filteredSeats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return districtScoped.filter((s) => {
      const count = s.declaredCount || 0;
      if (filterMode === 'DECLARED' && count === 0) return false;
      if (filterMode === 'TBD' && count > 0) return false;
      if (!q) return true;
      return (
        String(s.constituency || '').toLowerCase().includes(q) ||
        String(s.district || '').toLowerCase().includes(q) ||
        (s.declaredParties || []).some((p) => String(p).toLowerCase().includes(q)) ||
        (s.declaredNames || []).some((n) => String(n).toLowerCase().includes(q))
      );
    });
  }, [districtScoped, filterMode, searchQuery]);

  const safeSlug = stateSlug || 'state';
  const stateName = stateInfo?.state || safeSlug.replace(/-/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()) || 'State';
  const pageTitle = `${stateName} Assembly Election 2027 — Candidates & Constituencies | The Opinar`;
  const pageDesc = `Complete list of ${stateName} 2027 Assembly constituencies (${stateInfo?.assemblySeats || seats.length || ''} seats), declared party candidates, and voter polls.`;

  return (
    <div className="container page-main-container" style={{ padding: '24px 28px 56px' }}>
      <Helmet>
        <title>{pageTitle}</title>
        <meta name="description" content={pageDesc} />
        <link rel="canonical" href={`https://www.opinar.in/live-2027/${safeSlug}`} />
      </Helmet>

      {/* BROADSHEET HEADER */}
      <header className="broadsheet-page-header" style={{ padding: '22px 26px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '20px' }}>
          <div>
            <div className="broadsheet-kicker">
              {`2027 ASSEMBLY • ${stateInfo?.expectedWindow || '2027'}`}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginBottom: '8px' }}>
              <h1 className="broadsheet-title" style={{ margin: 0 }}>
                {trState(stateName)}
              </h1>
              {typeof stateInfo?.daysUntil === 'number' && stateInfo.daysUntil > 0 && (
                <span style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '11px',
                  fontWeight: 700,
                  padding: '3px 9px',
                  border: '1px solid #FCA5A5',
                  backgroundColor: '#FEF2F2',
                  color: '#B91C1C',
                  letterSpacing: '0.04em'
                }}>
                  {`${stateInfo.daysUntil}D LEFT`}
                </span>
              )}
            </div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '11.5px', color: 'var(--ink-slate)', display: 'flex', gap: '16px', flexWrap: 'wrap', letterSpacing: '0.04em' }}>
              <span><strong>{stateInfo?.assemblySeats || seats.length}</strong> SEATS</span>
              <span><strong>{`${stateInfo?.declaredSeats || 0} / ${stateInfo?.assemblySeats || seats.length}`}</strong> DECLARED</span>
              {stateInfo?.termEnds && <span>{`TERM ENDS: ${stateInfo.termEnds.toUpperCase()}`}</span>}
            </div>
          </div>

          {meterMeta && (
            <div style={{ width: '170px' }}>
              <RedSentimentMeter
                value={computedMeterValue}
                leftLabel={meterMeta.incumbent.party}
                rightLabel={meterMeta.lop.party}
                selectedSide={selectedMeterSide}
                onVoteLeft={() => handleStateMeterVote(meterMeta.incumbent.id)}
                onVoteRight={() => handleStateMeterVote(meterMeta.lop.id)}
                showPercentages={Boolean(selectedMeterSide)}
                leftPct={meterLeftPct}
                rightPct={meterRightPct}
                totalVotes={liveMeter && liveMeter.total > 0 ? liveMeter.total : (selectedMeterSide ? 1 : 0)}
              />
            </div>
          )}
        </div>
      </header>

      {loading ? (
        <div style={{ padding: '48px', textAlign: 'center', fontFamily: 'var(--font-mono)', fontSize: '12px', color: 'var(--ink-pewter)', letterSpacing: '0.08em' }}>
          {`LOADING ${stateName.toUpperCase()} CONSTITUENCIES...`}
        </div>
      ) : (
        <div className="two-column-grid" style={{ display: 'grid', gridTemplateColumns: '250px 1fr', gap: '28px', alignItems: 'start' }}>
          {/* LEFT DISTRICT INDEX (Collapsible on mobile, auto-closes on selection) */}
          <aside className="gazette-card" style={{ padding: '14px 16px', borderTop: '3px solid var(--ink-black)', position: 'sticky', top: '84px' }}>
            <button
              type="button"
              className="mobile-filter-toggle"
              onClick={() => setIsDistrictOpen((prev) => !prev)}
              aria-expanded={isDistrictOpen}
            >
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {`District: ${selectedDistrict === 'All' ? `All Districts (${seats.length})` : `${selectedDistrict} (${districtScoped.length})`}`}
              </span>
              {isDistrictOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>

            <div className="desktop-filter-heading" style={{ fontFamily: 'var(--font-mono)', fontSize: '10.5px', fontWeight: 700, letterSpacing: '0.1em', color: 'var(--ink-black)', marginBottom: '10px', textTransform: 'uppercase' }}>
              {`${t('districts')} (${districts.length})`}
            </div>

            <div className={`mobile-filter-body ${isDistrictOpen ? 'is-open' : ''}`} style={{ marginTop: isDistrictOpen ? '10px' : 0 }}>
              <div style={{ position: 'relative', marginBottom: '10px' }}>
                <Search size={13} color="#575753" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="text"
                  placeholder={t('filterDistrict')}
                  value={districtSearch}
                  onChange={(e) => setDistrictSearch(e.target.value)}
                  style={{ paddingLeft: '30px', height: '36px', fontSize: '13px' }}
                />
              </div>
              <div style={{ maxHeight: '360px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <button
                  type="button"
                  onClick={() => { setSelectedDistrict('All'); setIsDistrictOpen(false); }}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '9px 10px',
                    border: 'none',
                    cursor: 'pointer',
                    textAlign: 'left',
                    fontSize: '13px',
                    fontFamily: 'var(--font-sans)',
                    fontWeight: selectedDistrict === 'All' ? 700 : 500,
                    backgroundColor: selectedDistrict === 'All' ? 'var(--ink-black)' : 'transparent',
                    color: selectedDistrict === 'All' ? '#FFFFFF' : 'var(--ink-charcoal)'
                  }}
                >
                  <span>{t('allDistricts')}</span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', opacity: 0.8 }}>{seats.length}</span>
                </button>
                {filteredDistricts.map(([dist, cnt]) => {
                  const active = selectedDistrict === dist;
                  return (
                    <button
                      key={dist}
                      type="button"
                      onClick={() => { setSelectedDistrict(dist); setIsDistrictOpen(false); }}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        padding: '9px 10px',
                        border: 'none',
                        cursor: 'pointer',
                        textAlign: 'left',
                        fontSize: '13px',
                        fontFamily: 'var(--font-sans)',
                        fontWeight: active ? 700 : 500,
                        backgroundColor: active ? 'var(--ink-black)' : 'transparent',
                        color: active ? '#FFFFFF' : 'var(--ink-charcoal)'
                      }}
                    >
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', paddingRight: '6px' }}>{dist}</span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', opacity: 0.8 }}>{cnt}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>

          {/* RIGHT CONSTITUENCY PANEL */}
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '14px', flexWrap: 'wrap', gap: '12px' }}>
              <div className="mobile-scroll-tabs">
                <button
                  type="button"
                  onClick={() => setFilterMode('ALL')}
                  className={`broadsheet-tab ${filterMode === 'ALL' ? 'active' : ''}`}
                >
                  {`${t('all')} (${districtScoped.length})`}
                </button>
                <button
                  type="button"
                  onClick={() => setFilterMode('DECLARED')}
                  className={`broadsheet-tab ${filterMode === 'DECLARED' ? 'active' : ''}`}
                >
                  {`${t('declared')} (${declaredInScope})`}
                </button>
                <button
                  type="button"
                  onClick={() => setFilterMode('TBD')}
                  className={`broadsheet-tab ${filterMode === 'TBD' ? 'active' : ''}`}
                >
                  {`${t('tbd')} (${districtScoped.length - declaredInScope})`}
                </button>
              </div>

              <div className="responsive-search-box" style={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: '8px', width: '280px', maxWidth: '100%' }}>
                <div style={{ position: 'relative', width: '100%' }}>
                  <Search size={14} color="#575753" style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)' }} />
                  <input
                    type="text"
                    placeholder={t('searchSeatPlaceholder')}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    style={{ paddingLeft: '34px', height: '38px' }}
                  />
                </div>
              </div>
            </div>

            {filteredSeats.length === 0 ? (
              <div className="gazette-card" style={{ padding: '44px', textAlign: 'center', fontFamily: 'var(--font-mono)', fontSize: '12px', color: 'var(--ink-pewter)' }}>
                NO MATCHING CONSTITUENCIES
              </div>
            ) : viewMode === 'grid' ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 260px), 1fr))', gap: '14px' }}>
                {filteredSeats.map((s) => {
                  const incParty = s.lastCycleParty || 'IND';
                  const incColor = getVibrantPartyColor(incParty);
                  const declaredCount = s.declaredCount || 0;
                  return (
                    <div
                      key={s.seatKey}
                      onClick={() => onSelectConstituency(safeSlug, s.constituencySlug)}
                      className="gazette-card"
                      style={{
                        padding: '16px 18px',
                        borderTop: `3px solid ${incColor}`,
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '12px'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontFamily: 'var(--font-mono)', fontSize: '10px', color: 'var(--ink-pewter)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                            {s.district || 'Other'}
                          </div>
                          <div style={{ fontFamily: 'var(--font-serif)', fontSize: '18px', fontWeight: 800, color: 'var(--ink-black)', marginTop: '2px' }}>
                            {s.constituency}
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: '4px', flexShrink: 0, alignItems: 'center' }}>
                          {s.reservation && s.reservation !== 'GEN' && (
                            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '9.5px', fontWeight: 700, padding: '2px 5px', border: '1px solid #D4D4D4', color: 'var(--ink-slate)', backgroundColor: 'var(--paper-tint)' }}>
                              {s.reservation}
                            </span>
                          )}
                          <PartyBadge party={incParty} size={15} showLabel={false} boxed />
                        </div>
                      </div>

                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '10.5px', fontWeight: declaredCount > 0 ? 700 : 500, color: declaredCount > 0 ? 'var(--ink-black)' : 'var(--ink-pewter)', lineHeight: 1.4 }}>
                        {declaredCount > 0 ? s.declaredParties.join(', ') : `2022 MLA: ${incParty}`}
                      </div>

                      <div style={{
                        display: 'flex',
                        justifyContent: 'flex-start',
                        alignItems: 'center',
                        paddingTop: '10px',
                        borderTop: '1px solid var(--rule-light)',
                        fontFamily: 'var(--font-mono)',
                        fontSize: '10px',
                        color: 'var(--ink-slate)',
                        marginTop: 'auto'
                      }}>
                        <span style={{
                          padding: '2px 6px',
                          fontWeight: 700,
                          letterSpacing: '0.05em',
                          border: declaredCount > 0 ? '1px solid #111111' : '1px solid #D4D4D4',
                          backgroundColor: declaredCount > 0 ? '#111111' : '#F4F3EE',
                          color: declaredCount > 0 ? '#FFFFFF' : '#6B6B6B'
                        }}>
                          {declaredCount > 0 ? `${declaredCount} DECLARED` : 'TBD'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="gazette-card table-responsive" style={{ padding: 0, borderTop: '3px solid var(--ink-black)' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13.5px' }}>
                  <thead>
                    <tr style={{ backgroundColor: 'var(--ink-black)', color: '#FFFFFF', fontFamily: 'var(--font-mono)', fontSize: '10.5px', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                      <th style={{ padding: '12px 16px' }}>{t('colConstituency')}</th>
                      <th style={{ padding: '12px 16px' }}>{t('colDistrict')}</th>
                      <th style={{ padding: '12px 16px' }}>{t('colDeclaredParties')}</th>
                      <th style={{ padding: '12px 16px', textAlign: 'right' }}>{t('colPrevTotal')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredSeats.map((s) => (
                      <tr
                        key={s.seatKey}
                        onClick={() => onSelectConstituency(safeSlug, s.constituencySlug)}
                        style={{ borderBottom: '1px solid var(--rule-light)', cursor: 'pointer' }}
                        onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'var(--paper-tint)'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
                      >
                        <td style={{ padding: '12px 16px', fontFamily: 'var(--font-serif)', fontWeight: 800, color: 'var(--ink-black)' }}>
                          {s.constituency}
                        </td>
                        <td style={{ padding: '12px 16px', fontFamily: 'var(--font-sans)', fontSize: '12.5px', color: 'var(--ink-slate)' }}>
                          {s.district || 'Other'}
                        </td>
                        <td style={{ padding: '12px 16px', fontFamily: 'var(--font-mono)', fontSize: '11.5px', fontWeight: (s.declaredCount || 0) > 0 ? 700 : 500, color: (s.declaredCount || 0) > 0 ? 'var(--ink-black)' : 'var(--ink-pewter)' }}>
                          {(s.declaredCount || 0) > 0 ? s.declaredParties.join(', ') : 'TBD'}
                        </td>
                        <td style={{ padding: '12px 16px', textAlign: 'right', fontFamily: 'var(--font-mono)', fontSize: '12.5px', color: 'var(--ink-slate)' }}>
                          {s.total2022Candidates || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
