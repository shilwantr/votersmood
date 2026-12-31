import { Helmet } from 'react-helmet-async';
import React, { useState, useEffect } from 'react';
import { api } from '../api/client';
import { getCachedBootstrap, loadBootstrapOnce } from '../utils/bootstrapCache';
import ElectionCarousel2027 from '../components/ElectionCarousel2027';
import OfficialElectionPoll from '../components/OfficialElectionPoll';
import AdSlot from '../components/AdSlot';

const navigateClient = (path) => {
  window.history.pushState({}, '', path);
  window.dispatchEvent(new Event('popstate'));
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

export default function Home({ openRegisterModal }) {
  const [featuredLeaders, setFeaturedLeaders] = useState([]);
  const [spotlightPoll, setSpotlightPoll] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    const loadData = (showLoading = false) => {
      const cached = getCachedBootstrap();
      if (cached && Array.isArray(cached.officialElections) && cached.officialElections.length > 0 && showLoading) {
        setSpotlightPoll(cached.officialElections[0] || null);
      }
      if (showLoading) setLoading(true);
      Promise.all([
        api.getLeaderPulseLeaderboard({ limit: 5 }).catch(() => ({ leaders: [] })),
        loadBootstrapOnce()
      ]).then(([leadersData, boot]) => {
        if (!isMounted) return;
        const lbList = Array.isArray(leadersData) ? leadersData : (leadersData?.leaders || []);
        setFeaturedLeaders(lbList.slice(0, 5));

        const pollsList = Array.isArray(boot?.officialElections) ? boot.officialElections : [];
        setSpotlightPoll(pollsList[0] || null);

        setLoading(false);
      }).catch(() => {
        if (isMounted) setLoading(false);
      });
    };

    loadData(true);
    const intervalId = setInterval(() => {
      if (!document.hidden) loadData(false);
    }, 300000);

    return () => {
      isMounted = false;
      clearInterval(intervalId);
    };
  }, []);

  const handleSelectLeader = (leaderIdOrSlug) => {
    const cleanSlug = String(leaderIdOrSlug).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-');
    navigateClient(`/directory/${cleanSlug}`);
  };

  const safeFeaturedLeaders = Array.isArray(featuredLeaders) ? featuredLeaders : [];

  return (
    <div className="container front-page">
      <Helmet>
        <title>The Opinar Gazette | India Civic Pulse, 2027 Assembly Watch &amp; Electoral Chronicle</title>
        <meta name="description" content="Explore India's Civic Pulse: vote in the 2027 Assembly Elections Watch, inspect constituency returns (1952–2026), rate leaders, and join public debate on The Opinar Gazette." />
        <meta name="keywords" content="Opinar, 2027 assembly elections, UP election 2027, Punjab election 2027, Indian politics, Lok Sabha elections, civic intelligence, public voice" />
        <link rel="canonical" href="https://www.opinar.in/" />

        <meta property="og:title" content="The Opinar Gazette | India Civic Pulse & Political Intelligence" />
        <meta property="og:description" content="2027 Assembly Watch, live sentiment polls, and verified election archives across Indian states." />
        <meta property="og:url" content="https://www.opinar.in/" />
        <meta property="og:type" content="website" />

        <script type="application/ld+json">
          {JSON.stringify({
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "WebSite",
                "name": "The Opinar Gazette",
                "url": "https://www.opinar.in/",
                "potentialAction": {
                  "@type": "SearchAction",
                  "target": "https://www.opinar.in/directory?search={search_term_string}",
                  "query-input": "required name=search_term_string"
                }
              },
              {
                "@type": "Organization",
                "name": "Opinar",
                "url": "https://www.opinar.in/",
                "logo": "https://www.opinar.in/opinar_logo_vector.svg",
                "sameAs": []
              }
            ]
          })}
        </script>
      </Helmet>

      {/* 1. 2027 ASSEMBLY ELECTIONS WATCH CAROUSEL */}
      <ElectionCarousel2027 />

      {/* 2. IN-ARTICLE RESPONSIVE AD */}
      <AdSlot slot="2423200812" layout="in-article" format="fluid" />

      {/* 3. PUBLIC SENTIMENT & REPRESENTATIVE STANDINGS */}
      <section className="front-section">
        <div className="front-section-head">
          <h2 className="front-section-title">Public Sentiment &amp; Standings</h2>
          <button
            type="button"
            onClick={() => navigateClient('/polls')}
            className="front-section-action"
          >
            All Ballots →
          </button>
        </div>

        <div className="front-pulse-grid">
          <div className="front-poll-surface">
            {spotlightPoll ? (
              <OfficialElectionPoll election={spotlightPoll} openRegisterModal={openRegisterModal} />
            ) : (
              <div style={{ padding: '20px 0', textAlign: 'center' }}>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color: 'var(--ink-slate)', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: '8px' }}>
                  Public Ballot Box
                </div>
                <div style={{ fontFamily: 'var(--font-serif)', fontSize: '22px', fontWeight: 700, marginBottom: '8px' }}>
                  Citizen Sentiment Surveys Open
                </div>
                <p style={{ fontFamily: 'var(--font-sans)', fontSize: '14.5px', color: 'var(--ink-slate)', maxWidth: '420px', margin: '0 auto 20px' }}>
                  Cast your anonymous ballot on national and state electoral moods or evaluate sitting representatives.
                </p>
                <button type="button" onClick={() => navigateClient('/polls')} className="btn-primary" style={{ minHeight: '42px' }}>
                  Open Public Ballots
                </button>
              </div>
            )}
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '12px' }}>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--ink-black)' }}>
                Representative Standings
              </span>
              <button
                type="button"
                onClick={() => navigateClient('/polls?view=leaderboard')}
                className="front-section-action"
                style={{ padding: 0, minHeight: 'auto', fontSize: '10.5px' }}
              >
                Full Ledger →
              </button>
            </div>

            <div className="front-standings-list">
              {safeFeaturedLeaders.length === 0 ? (
                <div style={{ padding: '24px 20px', fontFamily: 'var(--font-sans)', fontSize: '14px', color: 'var(--ink-slate)' }}>
                  Compiling representative approval returns…
                </div>
              ) : (
                safeFeaturedLeaders.map((leader, idx) => {
                  const ratings = leader.pulse?.totalRatings || 0;
                  const pct = leader.pulse?.approvalPct || 0;
                  return (
                    <button
                      key={leader.id}
                      type="button"
                      onClick={() => handleSelectLeader(leader.id)}
                      className="front-standing-row"
                    >
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px', minWidth: 0 }}>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', fontWeight: 700, color: 'var(--ink-slate)', minWidth: '22px' }}>
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontFamily: 'var(--font-serif)', fontWeight: 700, fontSize: '16px', color: 'var(--ink-black)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {leader.name}
                          </div>
                          <div style={{ fontFamily: 'var(--font-mono)', fontSize: '10.5px', color: 'var(--ink-slate)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: '2px' }}>
                            {leader.party} · {leader.constituency}
                          </div>
                        </div>
                      </div>
                      <span
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontSize: '11px',
                          fontWeight: 700,
                          color: ratings > 0 ? 'var(--ink-black)' : 'var(--accent-crimson)',
                          whiteSpace: 'nowrap',
                          flexShrink: 0
                        }}
                      >
                        {ratings > 0 ? `${pct}%` : 'Rate →'}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
