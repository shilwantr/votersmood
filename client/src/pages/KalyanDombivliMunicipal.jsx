import React, { useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import ArrowLeft from 'lucide-react/dist/esm/icons/arrow-left';
import ArrowRight from 'lucide-react/dist/esm/icons/arrow-right';
import LayoutGrid from 'lucide-react/dist/esm/icons/layout-grid';
import List from 'lucide-react/dist/esm/icons/list';
import Search from 'lucide-react/dist/esm/icons/search';
import defaultMunicipalData from '../data/municipal_elections_data.json';
import { getVibrantPartyColor } from '../utils/party_utils';
import PartyBadge from '../components/PartyBadge';
import ChamberHemicycle from '../components/ChamberHemicycle';

const KDMC_ID = 'kdmc-kalyan-dombivli-2026';
const KDMC_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
let kdmcCachedDoc = null;
let kdmcCachedAt = 0;

function getWardGroupLabel(wardText = '') {
  const raw = String(wardText || '').trim();
  const m = raw.match(/ward\s*(\d+)/i);
  if (m) return `Ward ${m[1]}`;
  return 'Other Listed Seats';
}

function getWardGroupOrder(label = '') {
  const m = String(label).match(/ward\s*(\d+)/i);
  if (m) return Number(m[1]);
  return 9999;
}

export default function KalyanDombivliMunicipal({ onNavigate }) {
  const fallbackRecord = useMemo(() => {
    return (
      defaultMunicipalData.find((d) => d.id === KDMC_ID) ||
      defaultMunicipalData.find((d) => /kalyan-dombivli/i.test(d.name || '')) ||
      null
    );
  }, []);

  const [kdmc, setKdmc] = useState(fallbackRecord);
  const [wardSearch, setWardSearch] = useState('');
  const [partyFilter, setPartyFilter] = useState('ALL');
  const [viewMode] = useState('table');

  // Served directly from bundled municipal_elections_data.json (0 Firestore reads).

  const go = (path) => {
    if (typeof onNavigate === 'function') {
      onNavigate(path);
    } else if (typeof window !== 'undefined') {
      window.history.pushState({}, '', path);
      window.dispatchEvent(new Event('popstate'));
    }
  };

  const standings = useMemo(() => {
    return Array.isArray(kdmc?.partyStandings) ? kdmc.partyStandings : [];
  }, [kdmc]);

  const totalSeats = Number(kdmc?.totalSeats || 122);
  const majoritySeats = Number(kdmc?.majoritySeats || Math.floor(totalSeats / 2) + 1);
  const prevCycle = kdmc?.previousCycle || null;

  const comparisonRows = useMemo(() => {
    const prevList = Array.isArray(prevCycle?.partyStandings) ? prevCycle.partyStandings : [];
    const seen = new Set();
    const rows = [];
    for (const s of standings) {
      seen.add(s.party);
      const prevSeats = prevList.find((p) => p.party === s.party)?.seats ?? null;
      rows.push({
        party: s.party,
        seats: Number(s.seats || 0),
        share: s.voteShare || (totalSeats > 0 ? `${((Number(s.seats || 0) / totalSeats) * 100).toFixed(1)}%` : '0.0%'),
        prevSeats,
        diff: prevSeats !== null ? Number(s.seats || 0) - Number(prevSeats) : null
      });
    }
    return rows;
  }, [standings, prevCycle, totalSeats]);

  const allWardEntries = useMemo(() => {
    if (Array.isArray(kdmc?.wards) && kdmc.wards.length > 0) {
      return kdmc.wards.map((w) => ({
        ward: w.wardNo ? `Ward ${w.wardNo}${w.wardName ? ` · ${w.wardName}` : ''}` : (w.wardName || 'Ward'),
        winner: w.winner || '—',
        party: w.party || 'IND',
        note: w.note || 'Elected'
      }));
    }
    return Array.isArray(kdmc?.wardHighlights) ? kdmc.wardHighlights : [];
  }, [kdmc]);

  const wardParties = useMemo(() => {
    const counts = new Map();
    for (const w of allWardEntries) {
      const p = String(w.party || 'IND').trim();
      counts.set(p, (counts.get(p) || 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [allWardEntries]);

  const filteredWards = useMemo(() => {
    const q = wardSearch.trim().toLowerCase();
    return allWardEntries.filter((w) => {
      if (partyFilter !== 'ALL' && String(w.party || '').trim() !== partyFilter) return false;
      if (!q) return true;
      return `${w.ward || ''} ${w.winner || ''} ${w.party || ''} ${w.note || ''}`.toLowerCase().includes(q);
    });
  }, [allWardEntries, partyFilter, wardSearch]);

  const groupedWards = useMemo(() => {
    const map = new Map();
    for (const w of filteredWards) {
      const grp = getWardGroupLabel(w.ward);
      if (!map.has(grp)) map.set(grp, []);
      map.get(grp).push(w);
    }
    return Array.from(map.entries()).sort((a, b) => getWardGroupOrder(a[0]) - getWardGroupOrder(b[0]));
  }, [filteredWards]);

  if (!kdmc) {
    return (
      <div className="container page-main-container" style={{ padding: '48px 24px', textAlign: 'center' }}>
        <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: '24px', marginBottom: '12px' }}>
          Kalyan-Dombivli Municipal Corporation
        </h1>
        <button type="button" onClick={() => go('/elections/municipal')} className="btn-secondary">
          Back to Municipal Elections
        </button>
      </div>
    );
  }

  const yearLabel = kdmc.year || 2026;
  const pageTitle = `Kalyan-Dombivli Municipal Corporation (KDMC) ${yearLabel} — Ward Results | The Opinar`;
  const pageDesc = `KDMC ${yearLabel} civic election results across ${totalSeats} seats (${allWardEntries.length} listed ward winners), party standings, and officeholders under Kalyan Lok Sabha.`;

  return (
    <div className="container page-main-container" style={{ padding: '22px 28px 56px' }}>
      <Helmet>
        <title>{pageTitle}</title>
        <meta name="description" content={pageDesc} />
        <link rel="canonical" href="https://www.opinar.in/elections/municipal/kalyan-dombivli" />
      </Helmet>

      {/* Subtle Back Navigation Strip */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '10px',
        marginBottom: '14px',
        fontFamily: 'var(--font-mono)',
        fontSize: '11px'
      }}>
        <button
          type="button"
          onClick={() => go('/elections/lok-sabha/2024/maharashtra/kalyan')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            background: 'none',
            border: 'none',
            padding: 0,
            cursor: 'pointer',
            color: 'var(--ink-black)',
            fontFamily: 'inherit',
            fontSize: 'inherit',
            fontWeight: 700,
            letterSpacing: '0.04em'
          }}
        >
          <ArrowLeft size={13} />
          Kalyan Lok Sabha (2024)
        </button>

        <button
          type="button"
          onClick={() => go('/elections/municipal')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            background: 'none',
            border: 'none',
            padding: 0,
            cursor: 'pointer',
            color: 'var(--ink-pewter)',
            fontFamily: 'inherit',
            fontSize: 'inherit',
            letterSpacing: '0.04em'
          }}
        >
          All Municipal Bodies
          <ArrowRight size={12} />
        </button>
      </div>

      {/* Compact Broadsheet Masthead */}
      <header className="broadsheet-page-header" style={{ padding: '22px 26px', borderTop: '3px solid #0F766E' }}>
        <div className="broadsheet-kicker" style={{ color: '#0F766E' }}>
          {`${(kdmc.state || 'Maharashtra').toUpperCase()} · ${(kdmc.district || 'Thane').toUpperCase()} · ${String(kdmc.lastElectionDate || yearLabel).toUpperCase()}`}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '14px' }}>
          <h1 className="broadsheet-title" style={{ margin: 0 }}>
            Kalyan-Dombivli Municipal Corporation
          </h1>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', fontFamily: 'var(--font-mono)', fontSize: '10.5px', fontWeight: 700, letterSpacing: '0.06em' }}>
            <span style={{ padding: '4px 8px', backgroundColor: '#111111', color: '#FFFFFF' }}>
              {kdmc.status === 'RESULT' ? 'FINAL RESULT' : 'LIVE'}
            </span>
            <span style={{ padding: '4px 8px', border: '1px solid #D4D4D4', backgroundColor: '#FFFFFF', color: '#111111' }}>
              {`${totalSeats} SEATS`}
            </span>
            <span style={{ padding: '4px 8px', border: '1px solid #0F766E', backgroundColor: '#F0FDFA', color: '#0F766E' }}>
              {`MAJ ${majoritySeats}`}
            </span>
          </div>
        </div>
      </header>

      {/* Hero Split: Standings & Hemicycle + Officeholders */}
      <section
        className="two-column-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.15fr) minmax(0, 1fr)',
          gap: '20px',
          marginBottom: '24px',
          alignItems: 'stretch'
        }}
      >
        {/* Left: Party Standings */}
        <div className="gazette-card" style={{ padding: '20px 22px', borderTop: '2px solid var(--ink-black)', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px', flexWrap: 'wrap' }}>
            <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '19px', fontWeight: 800, margin: 0, color: 'var(--ink-black)' }}>
              {`${yearLabel} Party Standings`}
            </h2>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '10.5px', color: 'var(--ink-pewter)', fontWeight: 700 }}>
              {kdmc.rulingAlliance || kdmc.rulingParty || ''}
            </span>
          </div>

          {/* Stacked Seat-Share Bar */}
          {standings.length > 0 && (
            <div style={{ display: 'flex', height: '12px', width: '100%', overflow: 'hidden', border: '1px solid #111111' }}>
              {standings.map((ps) => {
                const widthPct = totalSeats > 0 ? (Number(ps.seats || 0) / totalSeats) * 100 : 0;
                return (
                  <div
                    key={ps.party}
                    title={`${ps.party}: ${ps.seats} seats (${widthPct.toFixed(1)}%)`}
                    style={{ width: `${widthPct}%`, backgroundColor: getVibrantPartyColor(ps.party) }}
                  />
                );
              })}
            </div>
          )}

          {/* Clean Standings Table */}
          <div className="table-responsive">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: 'var(--font-mono)', fontSize: '12px' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid var(--ink-black)', textAlign: 'left', fontSize: '10px', color: 'var(--ink-pewter)', letterSpacing: '0.07em' }}>
                  <th style={{ padding: '7px 8px' }}>PARTY</th>
                  <th style={{ padding: '7px 8px', textAlign: 'right' }}>{yearLabel}</th>
                  {prevCycle?.year && <th style={{ padding: '7px 8px', textAlign: 'right' }}>{prevCycle.year}</th>}
                  {prevCycle?.year && <th style={{ padding: '7px 8px', textAlign: 'right' }}>SWING</th>}
                  <th style={{ padding: '7px 8px', textAlign: 'right' }}>SHARE</th>
                </tr>
              </thead>
              <tbody>
                {comparisonRows.map((row) => (
                  <tr key={row.party} style={{ borderBottom: '1px solid var(--rule-light)' }}>
                    <td style={{ padding: '9px 8px' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                        <i style={{ width: '8px', height: '8px', backgroundColor: getVibrantPartyColor(row.party), display: 'inline-block', flexShrink: 0 }} />
                        <PartyBadge party={row.party} size={15} compact />
                      </span>
                    </td>
                    <td style={{ padding: '9px 8px', textAlign: 'right', fontWeight: 800, color: 'var(--ink-black)' }}>
                      {row.seats}
                    </td>
                    {prevCycle?.year && (
                      <td style={{ padding: '9px 8px', textAlign: 'right', color: 'var(--ink-pewter)' }}>
                        {row.prevSeats !== null ? row.prevSeats : '—'}
                      </td>
                    )}
                    {prevCycle?.year && (
                      <td style={{
                        padding: '9px 8px',
                        textAlign: 'right',
                        fontWeight: 700,
                        color: row.diff > 0 ? '#15803D' : row.diff < 0 ? '#DC2626' : '#64748B'
                      }}>
                        {row.diff === null ? '—' : row.diff > 0 ? `+${row.diff}` : String(row.diff)}
                      </td>
                    )}
                    <td style={{ padding: '9px 8px', textAlign: 'right', color: 'var(--ink-slate)' }}>
                      {row.share}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Hemicycle + Officeholders */}
        <div className="gazette-card" style={{ padding: '20px 22px', borderTop: '2px solid var(--ink-black)', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <ChamberHemicycle
            items={standings.map((ps) => ({
              party: ps.party,
              value: ps.seats,
              display: `${ps.seats} seats`,
              color: getVibrantPartyColor(ps.party)
            }))}
            total={totalSeats}
            centerValue={String(totalSeats)}
            centerLabel={`KDMC ${yearLabel}`}
            exactDots
            showStackedBar={false}
            showLegend={false}
            majorityMark={majoritySeats}
          />

          {Array.isArray(kdmc.keyLeaders) && kdmc.keyLeaders.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '8px' }}>
              {kdmc.keyLeaders.map((kl) => {
                const cardStyle = {
                  borderTop: '1px solid var(--rule-hairline)',
                  borderRight: '1px solid var(--rule-hairline)',
                  borderBottom: '1px solid var(--rule-hairline)',
                  borderLeft: `3px solid ${getVibrantPartyColor(kl.party)}`,
                  backgroundColor: kl.leaderId ? '#F8FAFC' : '#FFFFFF',
                  padding: '9px 11px',
                  textAlign: 'left',
                  width: '100%',
                  cursor: kl.leaderId ? 'pointer' : 'default'
                };
                const body = (
                  <>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: '9px', color: 'var(--ink-pewter)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                      {kl.role}
                    </div>
                    <div style={{ fontFamily: 'var(--font-serif)', fontSize: '13.5px', fontWeight: 800, color: 'var(--ink-black)', margin: '2px 0 4px' }}>
                      {kl.name}
                    </div>
                    <PartyBadge party={kl.party} size={13} compact />
                  </>
                );
                return kl.leaderId ? (
                  <button
                    key={kl.role}
                    type="button"
                    onClick={() => go(`/directory/${kl.leaderId}`)}
                    style={cardStyle}
                  >
                    {body}
                  </button>
                ) : (
                  <div key={kl.role} style={cardStyle}>
                    {body}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* WARD RESULTS SECTION */}
      <section className="gazette-card" style={{ padding: '22px', borderTop: '3px solid var(--ink-black)', marginBottom: '22px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px', flexWrap: 'wrap' }}>
            <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '21px', fontWeight: 900, margin: 0, color: 'var(--ink-black)' }}>
              Ward Results
            </h2>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '10.5px', fontWeight: 700, color: 'var(--ink-pewter)', letterSpacing: '0.06em' }}>
              {`${filteredWards.length} / ${allWardEntries.length} LISTED (${totalSeats} TOTAL SEATS)`}
            </span>
          </div>

          <div style={{ display: 'flex', gap: '6px' }}>
            <span className="broadsheet-tab active" style={{ cursor: 'default' }}>
              <List size={13} /> TABLE
            </span>
          </div>
        </div>

        {/* Search + Party Filter Strip */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '16px', paddingBottom: '14px', borderBottom: '1px solid var(--rule-light)' }}>
          <div className="mobile-scroll-tabs">
            <button
              type="button"
              onClick={() => setPartyFilter('ALL')}
              className={`broadsheet-tab ${partyFilter === 'ALL' ? 'active' : ''}`}
              style={{ padding: '4px 10px', fontSize: '10.5px' }}
            >
              {`ALL (${allWardEntries.length})`}
            </button>
            {wardParties.map(([p, cnt]) => (
              <button
                key={p}
                type="button"
                onClick={() => setPartyFilter(p)}
                className={`broadsheet-tab ${partyFilter === p ? 'active' : ''}`}
                style={{ padding: '4px 10px', fontSize: '10.5px' }}
              >
                {`${p} (${cnt})`}
              </button>
            ))}
          </div>

          <div className="responsive-search-box" style={{ position: 'relative', width: '260px', maxWidth: '100%' }}>
            <Search size={13} color="#575753" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
            <input
              type="text"
              placeholder="Search ward, winner, or party..."
              value={wardSearch}
              onChange={(e) => setWardSearch(e.target.value)}
              style={{ paddingLeft: '30px', height: '34px', fontSize: '12.5px', width: '100%' }}
            />
          </div>
        </div>

        {filteredWards.length === 0 ? (
          <div style={{ padding: '36px 16px', textAlign: 'center', fontFamily: 'var(--font-mono)', fontSize: '11.5px', color: 'var(--ink-pewter)' }}>
            NO MATCHING WARDS
          </div>
        ) : viewMode === 'panels' ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 290px), 1fr))', gap: '14px' }}>
            {groupedWards.map(([groupLabel, items]) => (
              <div
                key={groupLabel}
                style={{
                  borderTop: '2px solid var(--ink-black)',
                  borderRight: '1px solid var(--rule-hairline)',
                  borderBottom: '1px solid var(--rule-hairline)',
                  borderLeft: '1px solid var(--rule-hairline)',
                  backgroundColor: '#FFFFFF'
                }}
              >
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '8px 12px',
                  backgroundColor: 'var(--paper-tint)',
                  borderBottom: '1px solid var(--rule-light)',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '10.5px',
                  fontWeight: 700,
                  letterSpacing: '0.07em',
                  color: 'var(--ink-black)'
                }}>
                  <span>{groupLabel.toUpperCase()}</span>
                  <span style={{ color: 'var(--ink-pewter)' }}>{`${items.length} ${items.length === 1 ? 'SEAT' : 'SEATS'}`}</span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  {items.map((w, idx) => (
                    <div
                      key={`${groupLabel}-${w.ward}-${w.winner}-${idx}`}
                      style={{
                        padding: '9px 12px',
                        borderLeft: `3px solid ${getVibrantPartyColor(w.party)}`,
                        borderBottom: idx < items.length - 1 ? '1px solid var(--rule-light)' : 'none',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: '10px'
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontFamily: 'var(--font-mono)', fontSize: '9.5px', color: 'var(--ink-pewter)', fontWeight: 700 }}>
                          {w.ward}
                        </div>
                        <div style={{ fontFamily: 'var(--font-serif)', fontSize: '14.5px', fontWeight: 800, color: 'var(--ink-black)', marginTop: '1px' }}>
                          {w.winner}
                        </div>
                        {w.note && (
                          <div style={{ fontFamily: 'var(--font-sans)', fontSize: '11.5px', color: 'var(--ink-slate)', marginTop: '2px' }}>
                            {w.note}
                          </div>
                        )}
                      </div>
                      <div style={{ flexShrink: 0, paddingTop: '2px' }}>
                        <PartyBadge party={w.party} size={13} compact />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="table-responsive">
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
              <thead>
                <tr style={{ backgroundColor: 'var(--ink-black)', color: '#FFFFFF', fontFamily: 'var(--font-mono)', fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  <th style={{ padding: '10px 14px' }}>Ward / Panel</th>
                  <th style={{ padding: '10px 14px' }}>Councillor</th>
                  <th style={{ padding: '10px 14px' }}>Party</th>
                  <th style={{ padding: '10px 14px' }}>Status / Note</th>
                </tr>
              </thead>
              <tbody>
                {filteredWards.map((w, idx) => (
                  <tr key={`${w.ward}-${w.winner}-${idx}`} style={{ borderBottom: '1px solid var(--rule-light)' }}>
                    <td style={{ padding: '10px 14px', fontFamily: 'var(--font-mono)', fontSize: '11.5px', color: 'var(--ink-black)', fontWeight: 700, borderLeft: `3px solid ${getVibrantPartyColor(w.party)}` }}>
                      {w.ward}
                    </td>
                    <td style={{ padding: '10px 14px', fontFamily: 'var(--font-serif)', fontWeight: 800, color: 'var(--ink-black)' }}>
                      {w.winner}
                    </td>
                    <td style={{ padding: '10px 14px' }}>
                      <PartyBadge party={w.party} size={14} compact />
                    </td>
                    <td style={{ padding: '10px 14px', fontFamily: 'var(--font-sans)', fontSize: '12px', color: 'var(--ink-slate)' }}>
                      {w.note || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div style={{ marginTop: '14px', paddingTop: '10px', borderTop: '1px solid var(--rule-light)', fontFamily: 'var(--font-mono)', fontSize: '10.5px', color: 'var(--ink-pewter)' }}>
          {`Showing ${allWardEntries.length} verified ward winners out of ${totalSeats} total KDMC seats. Remaining ward rolls update from State Election Commission archives.`}
        </div>
      </section>

      {/* Linked Kalyan Lok Sabha Strip */}
      <footer style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '12px',
        padding: '14px 18px',
        border: '1px solid var(--rule-hairline)',
        backgroundColor: 'var(--paper-tint)',
        fontFamily: 'var(--font-mono)',
        fontSize: '11px'
      }}>
        <span style={{ color: 'var(--ink-slate)', fontWeight: 700, letterSpacing: '0.05em' }}>
          LINKED PARLIAMENTARY SEAT
        </span>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button type="button" onClick={() => go('/elections/lok-sabha/2024/maharashtra/kalyan')} className="btn-secondary" style={{ height: '30px', fontSize: '10.5px', padding: '0 12px' }}>
            Kalyan LS 2024 →
          </button>
          <button type="button" onClick={() => go('/elections/lok-sabha/2019/maharashtra/kalyan')} className="btn-secondary" style={{ height: '30px', fontSize: '10.5px', padding: '0 12px' }}>
            Kalyan LS 2019 →
          </button>
          <button type="button" onClick={() => go('/elections/municipal')} className="btn-secondary" style={{ height: '30px', fontSize: '10.5px', padding: '0 12px' }}>
            All Municipal Bodies →
          </button>
        </div>
      </footer>
    </div>
  );
}
