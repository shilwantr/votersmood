import React, { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import ArrowRight from 'lucide-react/dist/esm/icons/arrow-right';
import { api } from '../api/client';
import { getVibrantPartyColor } from '../utils/party_utils';
import ElectionCarousel2027 from '../components/ElectionCarousel2027';
import PartyBadge from '../components/PartyBadge';
import PaidInternshipAd from '../components/PaidInternshipAd';
import { useLanguage } from '../context/LanguageContext';

const FALLBACK_2027_STATES = [
  { slug: 'goa', id: 'goa', state: 'Goa', expectedWindow: 'Feb 2027', approxDate: '2027-02-14', termEnds: '14 Mar 2027', assemblySeats: 40, incumbentParty: 'BJP', declaredSeats: 0 },
  { slug: 'uttarakhand', id: 'uttarakhand', state: 'Uttarakhand', expectedWindow: 'Feb 2027', approxDate: '2027-02-14', termEnds: '28 Mar 2027', assemblySeats: 70, incumbentParty: 'BJP', declaredSeats: 0 },
  { slug: 'punjab', id: 'punjab', state: 'Punjab', expectedWindow: 'Feb 2027', approxDate: '2027-02-20', termEnds: '16 Mar 2027', assemblySeats: 117, incumbentParty: 'AAP', declaredSeats: 0 },
  { slug: 'manipur', id: 'manipur', state: 'Manipur', expectedWindow: 'Mar 2027', approxDate: '2027-03-01', termEnds: '13 Mar 2027', assemblySeats: 60, incumbentParty: 'BJP', declaredSeats: 0 },
  { slug: 'uttar-pradesh', id: 'up', state: 'Uttar Pradesh', expectedWindow: 'Mar 2027', approxDate: '2027-03-01', termEnds: '22 May 2027', assemblySeats: 403, incumbentParty: 'BJP', declaredSeats: 0 }
];

function computeDaysUntil(isoDate) {
  const target = Date.parse(isoDate);
  if (Number.isNaN(target)) return null;
  const diff = Math.ceil((target - Date.now()) / (1000 * 60 * 60 * 24));
  return diff > 0 ? diff : 0;
}

const DEFAULT_STATES_WITH_DAYS = FALLBACK_2027_STATES.map((s) => ({
  ...s,
  daysUntil: computeDaysUntil(s.approxDate)
}));

export default function Live2027Hub({ onSelectState }) {
  const { t, stateName } = useLanguage();
  const [states, setStates] = useState(DEFAULT_STATES_WITH_DAYS);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    api.getLive2027States()
      .then((res) => {
        if (active && Array.isArray(res?.states) && res.states.length > 0) {
          setStates(res.states);
        }
      })
      .catch(() => {
        // Keep built-in 5-state fallback so the table is never empty
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const totalSeats = states.reduce((sum, s) => sum + (s.assemblySeats || 0), 0);
  const totalDeclaredSeats = states.reduce((sum, s) => sum + (s.declaredSeats || 0), 0);

  return (
    <div className="container page-main-container" style={{ padding: '24px 28px 56px' }}>
      <Helmet>
        <title>{'Live 2027 Assembly Elections — Seats, Candidates & Polls | The Opinar'}</title>
        <meta
          name="description"
          content="Track 2027 Assembly Elections across Uttar Pradesh, Punjab, Uttarakhand, Manipur, and Goa — all 690 constituencies, declared candidates, and voter sentiment."
        />
        <link rel="canonical" href="https://www.opinar.in/live-2027" />
      </Helmet>

      {/* Top 5-State Sentiment Meter (same component as Home) */}
      <ElectionCarousel2027 />

      {/* PaidInternship.in House Promo */}
      <PaidInternshipAd variant="referral" />

      {/* Minimal State Ledger Table */}
      <section style={{ marginTop: '36px' }}>
        <div className="broadsheet-section-header">
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px', flexWrap: 'wrap' }}>
            <h2 className="broadsheet-section-title">{t('dueIn2027')}</h2>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em', color: 'var(--ink-slate)', textTransform: 'uppercase' }}>
              {`${states.length || 5} ${t('statesLabel')} · ${totalSeats || 690} ${t('seats')}`}
            </span>
          </div>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', fontWeight: 700, color: 'var(--ink-pewter)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            {`${totalDeclaredSeats} / ${totalSeats || 690} ${t('seatsWithDeclared')}`}
          </span>
        </div>

        <div className="gazette-card table-responsive" style={{ padding: 0, borderTop: '3px solid var(--ink-black)' }}>
          {loading ? (
            <div style={{ padding: '36px', textAlign: 'center', fontFamily: 'var(--font-mono)', fontSize: '12px', color: 'var(--ink-pewter)', letterSpacing: '0.08em' }}>
              LOADING 2027 SCHEDULE...
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '14px' }}>
              <thead>
                <tr style={{ backgroundColor: 'var(--ink-black)', color: '#FFFFFF', fontFamily: 'var(--font-mono)', fontSize: '10.5px', textTransform: 'uppercase', letterSpacing: '0.09em' }}>
                  <th style={{ padding: '13px 18px' }}>{t('colState')}</th>
                  <th style={{ padding: '13px 18px' }}>{t('colNextElection')}</th>
                  <th style={{ padding: '13px 18px' }}>{t('colIncumbent')}</th>
                  <th style={{ padding: '13px 18px', textAlign: 'right' }}>{t('colTotalSeats')}</th>
                  <th style={{ padding: '13px 18px', textAlign: 'right' }}>{t('colDeclared')}</th>
                  <th style={{ padding: '13px 18px', width: '40px' }} aria-hidden="true" />
                </tr>
              </thead>
              <tbody>
                {states.map((st) => {
                  const incColor = getVibrantPartyColor(st.incumbentParty);
                  return (
                    <tr
                      key={st.slug}
                      onClick={() => onSelectState(st.slug)}
                      style={{ borderBottom: '1px solid var(--rule-hairline)', cursor: 'pointer', transition: 'background-color 120ms ease' }}
                      onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'var(--paper-tint)'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
                    >
                      <td style={{ padding: '15px 18px', fontFamily: 'var(--font-serif)', fontSize: '17px', fontWeight: 800, color: 'var(--ink-black)', borderLeft: `3px solid ${incColor}` }}>
                        {stateName(st.state)}
                      </td>
                      <td style={{ padding: '15px 18px' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: '13.5px', color: 'var(--ink-black)' }}>
                            {st.expectedWindow}
                          </span>
                          {typeof st.daysUntil === 'number' && st.daysUntil > 0 && (
                            <span style={{
                              fontFamily: 'var(--font-mono)',
                              fontSize: '10px',
                              fontWeight: 700,
                              padding: '2px 7px',
                              border: '1px solid #FCA5A5',
                              backgroundColor: '#FEF2F2',
                              color: '#B91C1C',
                              letterSpacing: '0.03em'
                            }}>
                              {`${st.daysUntil}d`}
                            </span>
                          )}
                        </div>
                      </td>
                      <td style={{ padding: '15px 18px' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                          <span aria-hidden="true" style={{ width: '7px', height: '7px', backgroundColor: incColor, display: 'inline-block', flexShrink: 0 }} />
                          <PartyBadge party={st.incumbentParty} size={17} compact />
                        </div>
                      </td>
                      <td style={{ padding: '15px 18px', textAlign: 'right', fontFamily: 'var(--font-mono)', fontSize: '13.5px', fontWeight: 700, color: 'var(--ink-black)' }}>
                        {st.assemblySeats}
                      </td>
                      <td style={{ padding: '15px 18px', textAlign: 'right', fontFamily: 'var(--font-mono)', fontSize: '12.5px', color: st.declaredSeats > 0 ? 'var(--ink-black)' : 'var(--ink-pewter)', fontWeight: st.declaredSeats > 0 ? 700 : 500 }}>
                        {st.declaredSeats > 0 ? (
                          <span style={{ padding: '2px 7px', border: '1px solid #111111', backgroundColor: 'var(--paper-tint)' }}>
                            {`${st.declaredSeats} / ${st.assemblySeats}`}
                          </span>
                        ) : 'TBD'}
                      </td>
                      <td style={{ padding: '15px 18px', textAlign: 'right', color: 'var(--ink-slate)' }}>
                        <ArrowRight size={14} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
