import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Helmet } from 'react-helmet-async';
import { getVibrantPartyColor } from '../utils/party_utils';
import PartyBadge from './PartyBadge';
import ChamberHemicycle from './ChamberHemicycle';
import { api } from '../api/client';
import defaultMunicipalData from '../data/municipal_elections_data.json';
import Search from 'lucide-react/dist/esm/icons/search';
import X from 'lucide-react/dist/esm/icons/x';

const MUN_CACHE_KEY = 'opinar_cache_municipal_elections';
const MUN_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
let municipalMemoryCache = null;
let municipalMemoryAt = 0;

const BODY_TIERS = [
  { id: 'ALL', label: 'Body Type: All Types' },
  { id: 'MAHANAGAR_PALIKA', label: 'Mahanagar Palika' },
  { id: 'NAGAR_PALIKA', label: 'Nagar Palika' },
  { id: 'NAGAR_PARISHAD', label: 'Nagar Parishad' },
  { id: 'NAGAR_PANCHAYAT', label: 'Nagar Panchayat' }
];

const normalizeState = (s = '') => {
  const clean = String(s).trim().replace(/\s+/g, ' ');
  if (/^nct of delhi$/i.test(clean) || /^delhi$/i.test(clean)) return 'Delhi';
  if (/^orissa$/i.test(clean)) return 'Odisha';
  if (/^pondicherry$/i.test(clean)) return 'Puducherry';
  if (/^uttaranchal$/i.test(clean)) return 'Uttarakhand';
  return clean;
};

const getPositiveStandings = (mb) => {
  const raw = Array.isArray(mb?.partyStandings) ? mb.partyStandings : [];
  const positive = raw
    .filter((p) => Number(p?.seats || 0) > 0)
    .map((p) => ({ party: String(p.party || 'IND').trim(), seats: Number(p.seats || 0) }))
    .sort((a, b) => b.seats - a.seats);

  const total = Number(mb?.totalSeats || 0);
  const sum = positive.reduce((s, p) => s + p.seats, 0);
  if (total > sum && positive.length > 0) {
    positive.push({ party: 'Others', seats: total - sum });
  }
  return positive;
};

const getRulingShort = (mb, positiveStandings) => {
  if (positiveStandings.length > 0 && positiveStandings[0].party) return positiveStandings[0].party;
  if (mb?.rulingParty) return String(mb.rulingParty).split(/[/(]/)[0].trim();
  return '—';
};

const getBodyKey = (item) => {
  const baseName = String(item?.name || '')
    .replace(/\s*\([^)]*\)\s*$/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
  return `${baseName}|${normalizeState(item?.state).toLowerCase()}`;
};

function readCycleFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const val = params.get('cycle');
    return val ? Number(val) : null;
  } catch {
    return null;
  }
}

function syncCycleToUrl(year) {
  try {
    const url = new URL(window.location.href);
    if (year) url.searchParams.set('cycle', String(year));
    else url.searchParams.delete('cycle');
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
  } catch {
    // ignore history errors
  }
}

export default function MunicipalView() {
  const [data, setData] = useState(defaultMunicipalData);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedState, setSelectedState] = useState('ALL');
  const [selectedTier, setSelectedTier] = useState('ALL');
  const [selectedBodyKey, setSelectedBodyKey] = useState(null);
  const [selectedYear, setSelectedYear] = useState(() => readCycleFromUrl());
  const [modalBody, setModalBody] = useState(null);
  const [wardSearch, setWardSearch] = useState('');
  const [munPulseMap, setMunPulseMap] = useState({});
  const [savingMunPulse, setSavingMunPulse] = useState(false);

  const inspectorRef = useRef(null);

  // Served directly from bundled municipal_elections_data.json (0 Firestore reads on every visit).

  // Group records by unique corporation/body with sorted cycles array
  const groupedBodies = useMemo(() => {
    const map = new Map();
    for (const item of data) {
      if (!item || item.type === 'GRAM_PANCHAYAT' || !item.name) continue;
      const key = getBodyKey(item);
      if (!map.has(key)) {
        map.set(key, { key, name: item.name, state: normalizeState(item.state), type: item.type, cycles: [] });
      }
      const grp = map.get(key);
      const yr = Number(item.year || 0);
      const existingIdx = grp.cycles.findIndex((c) => Number(c.year) === yr);
      if (existingIdx === -1) {
        grp.cycles.push(item);
      } else {
        // Keep the record with richer party breakdown / acronym label
        const existingLen = Array.isArray(grp.cycles[existingIdx].partyStandings) ? grp.cycles[existingIdx].partyStandings.length : 0;
        const incomingLen = Array.isArray(item.partyStandings) ? item.partyStandings.length : 0;
        if (incomingLen > existingLen || (incomingLen === existingLen && /\(/.test(item.name || ''))) {
          grp.cycles[existingIdx] = item;
        }
      }
      if (/\(/.test(item.name || '') && !/\(/.test(grp.name || '')) {
        grp.name = item.name;
      }
    }

    const list = [];
    for (const grp of map.values()) {
      grp.cycles.sort((a, b) => Number(a.year || 0) - Number(b.year || 0));
      const latest = grp.cycles[grp.cycles.length - 1];
      const latestStandings = getPositiveStandings(latest);
      list.push({
        ...grp,
        latest,
        latestYear: Number(latest?.year || 0),
        latestStandings,
        rulingShort: getRulingShort(latest, latestStandings),
        totalSeats: Number(latest?.totalSeats || 0),
        isBehemoth: Boolean(latest?.isBehemoth)
      });
    }

    list.sort((a, b) => {
      if (a.isBehemoth !== b.isBehemoth) return a.isBehemoth ? -1 : 1;
      if (b.totalSeats !== a.totalSeats) return b.totalSeats - a.totalSeats;
      return a.name.localeCompare(b.name);
    });
    return list;
  }, [data]);

  const statesList = useMemo(() => {
    const set = new Set();
    groupedBodies.forEach((g) => {
      if (g.state) set.add(g.state);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [groupedBodies]);

  const filteredBodies = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return groupedBodies.filter((g) => {
      if (selectedState !== 'ALL' && g.state.toLowerCase() !== selectedState.toLowerCase()) return false;
      if (selectedTier !== 'ALL') {
        const tier = g.type || '';
        if (selectedTier === 'NAGAR_PARISHAD') {
          if (tier !== 'NAGAR_PARISHAD' && tier !== 'NAGAR_PANCHAYAT') return false;
        } else if (tier !== selectedTier) {
          return false;
        }
      }
      if (q) {
        const hay = g.cycles
          .map((c) => `${c.name || ''} ${c.state || ''} ${c.district || ''} ${c.mayor || ''} ${c.rulingParty || ''}`)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [groupedBodies, searchQuery, selectedState, selectedTier]);

  // Keep a valid selected body on load and after filtering
  const activeGroup = useMemo(() => {
    if (!filteredBodies.length) return null;
    if (selectedBodyKey) {
      const hit = filteredBodies.find((g) => g.key === selectedBodyKey);
      if (hit) return hit;
    }
    return filteredBodies[0];
  }, [filteredBodies, selectedBodyKey]);

  const activeCycle = useMemo(() => {
    if (!activeGroup) return null;
    if (selectedYear) {
      const match = activeGroup.cycles.find((c) => Number(c.year) === Number(selectedYear));
      if (match) return match;
    }
    return activeGroup.latest;
  }, [activeGroup, selectedYear]);

  const handleSelectBody = (grp) => {
    setSelectedBodyKey(grp.key);
    const nextYr = grp.latestYear;
    setSelectedYear(nextYr);
    syncCycleToUrl(nextYr);
    if (typeof window !== 'undefined' && window.innerWidth <= 1024) {
      setTimeout(() => {
        inspectorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  };

  const handleSelectCycle = (yr) => {
    const numYr = Number(yr);
    setSelectedYear(numYr);
    syncCycleToUrl(numYr);
  };

  const activeStandings = useMemo(() => getPositiveStandings(activeCycle), [activeCycle]);
  const activeTotalWards = Number(activeCycle?.totalSeats || activeStandings.reduce((s, p) => s + p.seats, 0));
  const activeRuling = getRulingShort(activeCycle, activeStandings);
  const activeAccent = activeStandings[0] ? getVibrantPartyColor(activeStandings[0].party) : '#111111';

  const seoTitle = selectedState !== 'ALL'
    ? `${selectedState} Municipal Election Results | The Opinar`
    : 'Municipal Election Results India | The Opinar';
  const seoDescription = `Inspect ward-level hemicycles, ruling parties, and election cycles across ${filteredBodies.length} Indian municipal corporations and urban local bodies.`;

  return (
    <div>
      <Helmet>
        <title>{seoTitle}</title>
        <meta name="description" content={seoDescription} />
        <link rel="canonical" href="https://www.opinar.in/elections/municipal" />
      </Helmet>

      {/* MINIMAL TOP COMMAND BAR (3 CONTROLS ONLY) */}
      <div className="gazette-card" style={{ padding: '12px 14px', marginBottom: '18px', borderTop: '3px solid var(--ink-black)' }}>
        <div className="mun-command-bar">
          {/* 1. Search Input */}
          <div className="mun-command-search" style={{ position: 'relative', flex: '1 1 320px', minWidth: '200px' }}>
            <Search size={14} color="#575753" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
            <input
              type="text"
              placeholder="Search corporation, city, district, or mayor..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ paddingLeft: '34px', paddingRight: searchQuery ? '32px' : '12px', height: '38px', width: '100%' }}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                style={{
                  position: 'absolute',
                  right: '8px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  padding: '2px',
                  cursor: 'pointer',
                  color: 'var(--ink-pewter)',
                  display: 'inline-flex'
                }}
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* 2. Deduplicated State Dropdown */}
          <select
            className="mun-command-select"
            value={selectedState}
            onChange={(e) => setSelectedState(e.target.value)}
            aria-label="Filter by state"
            style={{ width: 'auto', minWidth: '185px', height: '38px', flexShrink: 0 }}
          >
            <option value="ALL">State: All States</option>
            {statesList.map((st) => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>

          {/* 3. Body Type Dropdown */}
          <select
            className="mun-command-select"
            value={selectedTier}
            onChange={(e) => setSelectedTier(e.target.value)}
            aria-label="Filter by body type"
            style={{ width: 'auto', minWidth: '195px', height: '38px', flexShrink: 0 }}
          >
            {BODY_TIERS.map((t) => (
              <option key={t.id} value={t.id}>{t.label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* MASTER-DETAIL SPLIT LAYOUT */}
      {filteredBodies.length === 0 ? (
        <div className="gazette-card" style={{ padding: '44px 24px', textAlign: 'center' }}>
          <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '20px', fontWeight: 800, margin: '0 0 8px 0' }}>
            No Urban Local Bodies Matched
          </h3>
          <button
            type="button"
            onClick={() => { setSearchQuery(''); setSelectedState('ALL'); setSelectedTier('ALL'); }}
            className="btn-secondary"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="mun-master-detail">
          {/* LEFT PANEL — MINIMAL HORIZONTAL LIST */}
          <div className="gazette-card" style={{ padding: 0, borderTop: '2px solid var(--ink-black)' }}>
            <div style={{
              padding: '10px 16px',
              borderBottom: '1px solid var(--rule-hairline)',
              backgroundColor: 'var(--paper-tint)',
              fontFamily: 'var(--font-mono)',
              fontSize: '10px',
              fontWeight: 700,
              letterSpacing: '0.09em',
              textTransform: 'uppercase',
              color: 'var(--ink-slate)'
            }}>
              {`${filteredBodies.length} URBAN LOCAL ${filteredBodies.length === 1 ? 'BODY' : 'BODIES'}`}
            </div>

            <div>
              {filteredBodies.map((grp) => {
                const isActive = activeGroup?.key === grp.key;
                const leadColor = grp.latestStandings[0]
                  ? getVibrantPartyColor(grp.latestStandings[0].party)
                  : '#FF671F';

                return (
                  <button
                    key={grp.key}
                    type="button"
                    onClick={() => handleSelectBody(grp)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '16px',
                      width: '100%',
                      padding: '13px 16px',
                      textAlign: 'left',
                      cursor: 'pointer',
                      borderTop: 'none',
                      borderRight: 'none',
                      borderBottom: '1px solid var(--rule-light)',
                      borderLeft: isActive ? `4px solid ${leadColor}` : '4px solid transparent',
                      backgroundColor: isActive ? 'var(--paper-tint)' : '#FFFFFF',
                      transition: 'background-color 120ms ease'
                    }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{
                        fontFamily: 'var(--font-serif)',
                        fontSize: '16px',
                        fontWeight: 800,
                        color: 'var(--ink-black)',
                        lineHeight: 1.25,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}>
                        {grp.name}
                      </div>
                      <div style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '10.5px',
                        color: 'var(--ink-pewter)',
                        marginTop: '3px',
                        letterSpacing: '0.02em'
                      }}>
                        {`${grp.state} · ${grp.latestYear} | Ruling: ${grp.rulingShort}`}
                      </div>
                    </div>

                    {/* Compact Proportional Stacked Seat-Split Bar */}
                    {grp.latestStandings.length > 0 && grp.totalSeats > 0 && (
                      <div
                        aria-hidden="true"
                        style={{
                          display: 'flex',
                          width: '96px',
                          height: '8px',
                          backgroundColor: '#E5E5E5',
                          border: '1px solid #111111',
                          overflow: 'hidden',
                          flexShrink: 0
                        }}
                      >
                        {grp.latestStandings.map((p, idx) => (
                          <div
                            key={`${grp.key}-${p.party}-${idx}`}
                            style={{
                              width: `${(p.seats / grp.totalSeats) * 100}%`,
                              height: '100%',
                              backgroundColor: getVibrantPartyColor(p.party)
                            }}
                          />
                        ))}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* RIGHT PANEL — LIVE STICKY INSPECTOR */}
          {activeGroup && activeCycle && (
            <aside
              ref={inspectorRef}
              className="gazette-card mun-inspector-sticky"
              style={{ padding: '18px 20px', borderTop: `3px solid ${activeAccent}`, backgroundColor: '#FFFFFF' }}
            >
              {/* Header */}
              <div style={{ marginBottom: '12px' }}>
                <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '21px', fontWeight: 900, color: 'var(--ink-black)', margin: 0, lineHeight: 1.2 }}>
                  {activeCycle.name}
                </h2>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '10.5px', color: 'var(--ink-pewter)', marginTop: '4px', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                  {`${activeGroup.state} · ${(activeCycle.tierLabel || activeCycle.type || 'Urban Body').replace(/_/g, ' ')} · ${activeCycle.year}`}
                </div>
              </div>

              {/* Scrollable CYCLE Selector */}
              <div
                className="hide-scroll"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  overflowX: 'auto',
                  whiteSpace: 'nowrap',
                  paddingBottom: '10px',
                  marginBottom: '14px',
                  borderBottom: '1px solid var(--rule-hairline)'
                }}
              >
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '9.5px', fontWeight: 700, letterSpacing: '0.08em', color: 'var(--ink-pewter)', flexShrink: 0, marginRight: '2px' }}>
                  CYCLE:
                </span>
                {activeGroup.cycles.map((c) => {
                  const isSel = Number(c.year) === Number(activeCycle.year);
                  return (
                    <button
                      key={`cyc-${c.year}`}
                      type="button"
                      onClick={() => handleSelectCycle(c.year)}
                      style={{
                        padding: '3px 10px',
                        fontFamily: 'var(--font-mono)',
                        fontSize: '11px',
                        fontWeight: 700,
                        border: isSel ? `1px solid ${activeAccent}` : '1px solid #D4D4D4',
                        backgroundColor: isSel ? activeAccent : '#FFFFFF',
                        color: isSel ? '#FFFFFF' : '#525252',
                        cursor: 'pointer',
                        flexShrink: 0
                      }}
                    >
                      {c.year}
                    </button>
                  );
                })}
              </div>

              {/* Exact 1:1 Ward Hemicycle (NO Majority mark / line) */}
              {activeStandings.length > 0 && (
                <div style={{ marginBottom: '14px' }}>
                  <ChamberHemicycle
                    items={activeStandings.map((p) => ({
                      party: p.party,
                      value: p.seats,
                      display: `${p.seats} ${p.seats === 1 ? 'ward' : 'wards'}`,
                      color: getVibrantPartyColor(p.party)
                    }))}
                    total={activeTotalWards}
                    centerValue={String(activeTotalWards)}
                    centerLabel="WARDS"
                    exactDots
                    showStackedBar={false}
                    showLegend={false}
                    majorityMark={null}
                  />
                </div>
              )}

              {/* Full Winning Party List (all >= 1 ward) */}
              {activeStandings.length > 0 && (
                <div style={{
                  maxHeight: '220px',
                  overflowY: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '5px',
                  paddingRight: '4px',
                  marginBottom: '14px',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '11.5px'
                }}>
                  {activeStandings.map((p, idx) => (
                    <div
                      key={`${activeCycle.id}-p-${p.party}-${idx}`}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '10px',
                        borderBottom: '1px dashed #E2E8F0',
                        paddingBottom: '4px'
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', minWidth: 0 }}>
                        <i style={{ width: '8px', height: '8px', backgroundColor: getVibrantPartyColor(p.party), display: 'inline-block', flexShrink: 0 }} />
                        <PartyBadge party={p.party} size={15} compact />
                      </span>
                      <strong style={{ color: 'var(--ink-black)', whiteSpace: 'nowrap' }}>
                        {`${p.seats} ${p.seats === 1 ? 'ward' : 'wards'}`}
                      </strong>
                    </div>
                  ))}
                </div>
              )}

              {/* Summary Footer & CTA */}
              <div style={{
                paddingTop: '12px',
                borderTop: '1px solid var(--rule-hairline)',
                marginBottom: '14px',
                fontFamily: 'var(--font-mono)',
                fontSize: '11px',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px' }}>
                  <span style={{ color: 'var(--ink-pewter)' }}>RULING PARTY:</span>
                  <strong style={{ color: 'var(--ink-black)' }}>{activeRuling}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px' }}>
                  <span style={{ color: 'var(--ink-pewter)' }}>MAYOR / HEAD:</span>
                  <span style={{ color: 'var(--ink-black)', fontWeight: 600, textAlign: 'right' }}>{activeCycle.mayor || '—'}</span>
                </div>
              </div>

              {activeCycle.id === 'kdmc-kalyan-dombivli-2026' || /kalyan-dombivli/i.test(activeCycle.name || '') ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => {
                      window.history.pushState({}, '', '/elections/municipal/kalyan-dombivli');
                      window.dispatchEvent(new Event('popstate'));
                    }}
                    className="btn-primary"
                    style={{ width: '100%', justifyContent: 'center', height: '38px', fontSize: '11px', letterSpacing: '0.07em' }}
                  >
                    {`OPEN ${activeTotalWards}-WARD KDMC PAGE →`}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setModalBody(activeCycle); setWardSearch(''); }}
                    className="btn-secondary"
                    style={{ width: '100%', justifyContent: 'center', height: '34px', fontSize: '10.5px', letterSpacing: '0.06em' }}
                  >
                    QUICK WARD PREVIEW
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => { setModalBody(activeCycle); setWardSearch(''); }}
                  className="btn-primary"
                  style={{ width: '100%', justifyContent: 'center', height: '38px', fontSize: '11px', letterSpacing: '0.07em' }}
                >
                  {`INSPECT ${activeTotalWards} WARDS →`}
                </button>
              )}
            </aside>
          )}
        </div>
      )}

      {/* DETAILED WARD LEDGER MODAL (summary prose lives here) */}
      {modalBody && (
        <div
          onClick={() => setModalBody(null)}
          style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(10,10,10,0.72)', zIndex: 300, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ backgroundColor: 'var(--paper-sheet)', border: '2px solid var(--ink-black)', boxShadow: 'var(--shadow-modal)', width: '100%', maxWidth: '720px', maxHeight: '88vh', overflowY: 'auto', padding: '28px', color: 'var(--ink-black)' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', marginBottom: '16px', paddingBottom: '12px', borderBottom: '4px double var(--ink-black)' }}>
              <div>
                <div style={{ fontSize: '10.5px', fontFamily: 'var(--font-mono)', color: 'var(--ink-pewter)', fontWeight: 700, letterSpacing: '0.08em' }}>
                  {`${(modalBody.tierLabel || modalBody.type).toUpperCase()} • ${normalizeState(modalBody.state).toUpperCase()} • ${modalBody.year}`}
                </div>
                <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '24px', fontWeight: 900, margin: '4px 0 0 0' }}>{modalBody.name}</h2>
              </div>
              <button type="button" onClick={() => setModalBody(null)} className="btn-secondary" style={{ height: '30px', padding: '0 10px', fontSize: '10.5px' }}>
                ✕ CLOSE
              </button>
            </div>

            {modalBody.summary && (
              <p style={{ fontFamily: 'var(--font-editorial)', fontSize: '14.5px', color: 'var(--ink-graphite)', lineHeight: 1.55, margin: '0 0 16px 0' }}>
                {modalBody.summary}
              </p>
            )}

            <div style={{ backgroundColor: 'var(--paper-canvas)', border: '1px solid var(--rule-hairline)', padding: '16px', marginBottom: '18px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
                <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '17px', fontWeight: 800, margin: 0 }}>{`Ward-Level Register (Wards 1–${modalBody.totalSeats})`}</h3>
                {(Array.isArray(modalBody.wards) && modalBody.wards.length > 0) || (Array.isArray(modalBody.wardHighlights) && modalBody.wardHighlights.length > 0) ? (
                  <input
                    type="text"
                    value={wardSearch}
                    onChange={(e) => setWardSearch(e.target.value)}
                    placeholder="Filter ward no. / councillor..."
                    style={{ width: '210px', padding: '6px 10px', fontSize: '12px' }}
                  />
                ) : null}
              </div>
              {Array.isArray(modalBody.wards) && modalBody.wards.length > 0 ? (
                <div style={{ maxHeight: '260px', overflowY: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', textAlign: 'left' }}>
                    <thead>
                      <tr style={{ borderBottom: '2px solid var(--ink-black)', fontFamily: 'var(--font-mono)', fontSize: '10.5px', textTransform: 'uppercase' }}>
                        <th style={{ padding: '6px 8px' }}>Ward</th>
                        <th style={{ padding: '6px 8px' }}>Councillor</th>
                        <th style={{ padding: '6px 8px' }}>Party</th>
                      </tr>
                    </thead>
                    <tbody>
                      {modalBody.wards
                        .filter((w) => !wardSearch || `${w.wardNo} ${w.wardName} ${w.winner} ${w.party}`.toLowerCase().includes(wardSearch.toLowerCase()))
                        .map((w, i) => (
                          <tr key={i} style={{ borderBottom: '1px solid var(--rule-light)' }}>
                            <td style={{ padding: '7px 8px', fontFamily: 'var(--font-mono)' }}>{`#${w.wardNo} ${w.wardName}`}</td>
                            <td style={{ padding: '7px 8px', fontFamily: 'var(--font-serif)', fontWeight: 700 }}>{w.winner}</td>
                            <td style={{ padding: '7px 8px', fontFamily: 'var(--font-mono)' }}>{w.party}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              ) : Array.isArray(modalBody.wardHighlights) && modalBody.wardHighlights.length > 0 ? (
                <div style={{ maxHeight: '260px', overflowY: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', textAlign: 'left' }}>
                    <thead>
                      <tr style={{ borderBottom: '2px solid var(--ink-black)', fontFamily: 'var(--font-mono)', fontSize: '10.5px', textTransform: 'uppercase' }}>
                        <th style={{ padding: '6px 8px' }}>Ward</th>
                        <th style={{ padding: '6px 8px' }}>Councillor</th>
                        <th style={{ padding: '6px 8px' }}>Party</th>
                      </tr>
                    </thead>
                    <tbody>
                      {modalBody.wardHighlights
                        .filter((w) => !wardSearch || `${w.ward} ${w.winner} ${w.party} ${w.note || ''}`.toLowerCase().includes(wardSearch.toLowerCase()))
                        .map((w, i) => (
                          <tr key={i} style={{ borderBottom: '1px solid var(--rule-light)' }}>
                            <td style={{ padding: '7px 8px', fontFamily: 'var(--font-mono)' }}>{w.ward}</td>
                            <td style={{ padding: '7px 8px', fontFamily: 'var(--font-serif)', fontWeight: 700 }}>{w.winner}</td>
                            <td style={{ padding: '7px 8px', fontFamily: 'var(--font-mono)' }}>{w.party}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div style={{ fontFamily: 'var(--font-editorial)', fontSize: '14px', color: 'var(--ink-graphite)', lineHeight: 1.6 }}>
                  {`This ${modalBody.tierLabel || 'urban local body'} comprises ${modalBody.totalSeats} elected wards across ${modalBody.district || modalBody.state}. Aggregate party ward totals are displayed in the inspector; individual councillor rolls populate progressively from State Election Commission archives.`}
                </div>
              )}
            </div>

            {(() => {
              const sk = `mun_${modalBody.id}`;
              const mp = munPulseMap[sk] || { satisfied: 0, neutral: 0, dissatisfied: 0, issues: {} };
              const voteMun = async (payload) => {
                if (savingMunPulse) return;
                setSavingMunPulse(true);
                try {
                  let tok = localStorage.getItem('opinar_voter_token');
                  if (!tok) {
                    tok = 'v_' + Math.random().toString(36).slice(2, 12);
                    localStorage.setItem('opinar_voter_token', tok);
                  }
                  const res = await api.voteConstituencyPulse({ seatKey: sk, voterToken: tok, ...payload });
                  if (res?.pulse) setMunPulseMap((prev) => ({ ...prev, [sk]: res.pulse }));
                } catch {}
                setSavingMunPulse(false);
              };
              return (
                <div style={{ backgroundColor: 'var(--paper-tint)', border: '1px solid var(--rule-hairline)', padding: '16px' }}>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', fontWeight: 700, letterSpacing: '0.06em', marginBottom: '10px' }}>
                    {`MUNICIPAL CIVIC SERVICE BALLOT — ${modalBody.name.toUpperCase()}`}
                  </div>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' }}>
                    {[
                      { k: 'satisfied', l: '[✓] Satisfactory Services', c: mp.satisfied || 0 },
                      { k: 'neutral', l: '[•] Average', c: mp.neutral || 0 },
                      { k: 'dissatisfied', l: '[✕] Requires Reform', c: mp.dissatisfied || 0 }
                    ].map((btn) => (
                      <button key={btn.k} type="button" onClick={() => voteMun({ rating: btn.k })} className="broadsheet-tab" style={{ flex: '1 1 auto', justifyContent: 'center' }}>
                        {`${btn.l} (${btn.c})`}
                      </button>
                    ))}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {[
                      { k: 'roads', l: 'Roads & Pavements' },
                      { k: 'water', l: 'Water & Drainage' },
                      { k: 'electricity', l: 'Street Lighting' },
                      { k: 'healthSchools', l: 'Sanitation & Dispensaries' }
                    ].map((iss) => (
                      <button key={iss.k} type="button" onClick={() => voteMun({ issueKey: iss.k })} className="broadsheet-tab" style={{ padding: '4px 10px', fontSize: '10.5px' }}>
                        {`${iss.l}${(mp.issues?.[iss.k] || 0) > 0 ? ` (${mp.issues[iss.k]})` : ''}`}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
