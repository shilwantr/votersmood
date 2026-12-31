import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { api } from '../api/client';
import AvatarSelectionModal from './AvatarSelectionModal';
import ProfileModal from './ProfileModal';
import StreakBadge from './StreakBadge';
import statesDistrictsData from '../data/india_states_districts.json';
import municipalData from '../data/municipal_elections_data.json';
import opinarLogo from '../assets/opinar_logo_vector.svg';
import live2027Icon from '../assets/live-2027-icon.png';

const Live2027Icon = ({ size = 24 }) => (
  <span className="live-2027-icon-wrap" aria-hidden="true">
    <img
      src={live2027Icon}
      alt=""
      width={size}
      height={size}
      className="live-2027-icon-img"
      style={{ width: `${size}px`, height: `${size}px` }}
    />
    <span className="live-2027-blink-dot" />
  </span>
);

const PulseIcon = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
  </svg>
);

const PillarIcon = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <path d="M3 21h18M3 7h18M6 7v14M10 7v14M14 7v14M18 7v14M12 3l9 4H3l9-4z" />
  </svg>
);

const BillIcon = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <rect x="4" y="3" width="16" height="18" />
    <path d="M8 8h8M8 12h8M8 16h5" />
  </svg>
);

const BallotIcon = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <path d="M18 20V10M12 20V4M6 20v-6" />
  </svg>
);

const UserIcon = ({ size = 19 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <circle cx="12" cy="8" r="4" />
    <path d="M5 20c0-3.87 3.13-7 7-7s7 3.13 7 7" />
  </svg>
);

const SearchIcon = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <circle cx="11" cy="11" r="7" />
    <path d="m21 21-4.35-4.35" />
  </svg>
);

const MenuIcon = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <path d="M4 7h16M4 12h16M4 17h16" />
  </svg>
);

const CloseIcon = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
);

const ELECTION_TIERS = [
  { id: 'MAP', label: 'India Electoral Atlas', path: '/elections/map' },
  { id: 'LOK_SABHA', label: 'Lok Sabha (1952–2024)', path: '/elections/lok-sabha' },
  { id: 'ASSEMBLY', label: 'State Assemblies', path: '/elections/state' },
  { id: 'MUNICIPAL', label: 'Municipal & Wards', path: '/elections/municipal' },
  { id: 'PANCHAYAT', label: 'Panchayati Raj', path: '/elections/panchayats' },
  { id: 'BY_ELECTION', label: 'By-Elections', path: '/elections/by-elections' }
];

const slugify = (val) =>
  String(val || '')
    .replace(/&/g, 'and')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export default function Navbar({
  activeTab = 'discussions',
  electionCategory = 'LOK_SABHA',
  setActiveTab,
  onNavigatePath,
  onSelectLeader,
  openRegisterModal: propOpenRegisterModal
}) {
  const { user, userProfile, logout, isAdmin, openRegisterModal: contextOpenRegisterModal } = useAuth();
  const { lang, setLang, t } = useLanguage();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mobileElectionsOpen, setMobileElectionsOpen] = useState(false);
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  const [searchExpanded, setSearchExpanded] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [leaderHits, setLeaderHits] = useState([]);
  const [activeResultIdx, setActiveResultIdx] = useState(-1);
  const [locSearch, setLocSearch] = useState(() => (typeof window !== 'undefined' ? window.location.search : ''));
  const [locPath, setLocPath] = useState(() => (typeof window !== 'undefined' ? window.location.pathname : '/'));

  const dropdownRef = useRef(null);
  const searchInputRef = useRef(null);
  const drawerRef = useRef(null);
  const drawerTriggerRef = useRef(null);

  const handleRegisterClick = propOpenRegisterModal || contextOpenRegisterModal;

  const userAvatar = userProfile?.avatarUrl
    || user?.avatarUrl
    || `https://api.dicebear.com/10.x/avataaars/svg?seed=${encodeURIComponent(user?.uid || user?.displayName || 'voter')}`;

  const isVerifiedStreak = !!(userProfile?.isVerifiedStreak || user?.isVerifiedStreak);

  useEffect(() => {
    const syncLocation = () => {
      setLocSearch(window.location.search);
      setLocPath(window.location.pathname);
    };
    window.addEventListener('popstate', syncLocation);
    return () => window.removeEventListener('popstate', syncLocation);
  }, []);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (searchExpanded) {
      const id = requestAnimationFrame(() => searchInputRef.current?.focus());
      return () => cancelAnimationFrame(id);
    }
  }, [searchExpanded]);

  useEffect(() => {
    const handleKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchExpanded(true);
      } else if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
        e.preventDefault();
        setSearchExpanded(true);
      } else if (e.key === 'Escape') {
        setSearchExpanded(false);
        setProfileDropdownOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setProfileDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const dialog = drawerRef.current;
    if (!dialog) return;
    if (drawerOpen) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
      drawerTriggerRef.current?.focus();
    }
  }, [drawerOpen]);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setLeaderHits([]);
      setSearchLoading(false);
      return;
    }
    setSearchLoading(true);
    const timer = setTimeout(() => {
      api.getLeaders({ search: q, limit: 5 })
        .then((res) => {
          const list = Array.isArray(res) ? res : (res?.leaders || []);
          setLeaderHits(list.slice(0, 5));
          setSearchLoading(false);
        })
        .catch(() => setSearchLoading(false));
    }, 180);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const localMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return { states: [], municipals: [] };
    const states = (statesDistrictsData || [])
      .filter((s) => (s.name || '').toLowerCase().includes(q))
      .slice(0, 3)
      .map((s) => ({
        kind: 'state',
        id: `st-${s.name}`,
        label: s.name,
        sub: `${(s.districts || []).length} Districts · Assembly & LS`,
        badge: 'STATE',
        path: `/elections/state/${slugify(s.name)}`
      }));
    const municipals = (municipalData || [])
      .filter((m) => (m.name || '').toLowerCase().includes(q) || (m.district || '').toLowerCase().includes(q))
      .slice(0, 3)
      .map((m) => ({
        kind: 'municipal',
        id: `mun-${m.id}`,
        label: m.name,
        sub: `${m.state} · ${m.totalSeats} Wards (${m.year})`,
        badge: 'MUNICIPAL',
        path: '/elections/municipal'
      }));
    return { states, municipals };
  }, [searchQuery]);

  const combinedResults = useMemo(() => [
    ...leaderHits.map((l) => ({
      kind: 'leader',
      id: l.id,
      label: l.name,
      sub: `${l.party || 'IND'} · ${l.constituency || 'Constituency'}, ${l.state || ''}`,
      badge: l.pulse?.totalRatings > 0 ? `${l.pulse.approvalPct}%` : (l.type === 'MP_LS' ? 'MP' : 'MLA'),
      path: `/directory/${l.id}`
    })),
    ...localMatches.states,
    ...localMatches.municipals
  ], [leaderHits, localMatches]);

  const navigateTo = (targetPath, fallbackTab = null) => {
    setSearchExpanded(false);
    setDrawerOpen(false);
    setSearchQuery('');
    if (onNavigatePath) {
      onNavigatePath(targetPath);
    } else if (fallbackTab && setActiveTab) {
      setActiveTab(fallbackTab);
    } else {
      window.history.pushState({}, '', targetPath);
      window.dispatchEvent(new Event('popstate'));
    }
    const qIdx = targetPath.indexOf('?');
    setLocPath(qIdx >= 0 ? targetPath.slice(0, qIdx) : targetPath);
    setLocSearch(qIdx >= 0 ? targetPath.slice(qIdx) : '');
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveResultIdx((prev) => Math.min(combinedResults.length - 1, prev + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveResultIdx((prev) => Math.max(-1, prev - 1));
    } else if (e.key === 'Enter' && combinedResults.length > 0) {
      e.preventDefault();
      const chosen = activeResultIdx >= 0 ? combinedResults[activeResultIdx] : combinedResults[0];
      if (chosen) {
        if (chosen.kind === 'leader' && onSelectLeader) {
          setSearchExpanded(false);
          setDrawerOpen(false);
          setSearchQuery('');
          onSelectLeader(chosen.id);
        } else {
          navigateTo(chosen.path);
        }
      }
    }
  };

  const navigateToLive2027 = () => {
    setSearchExpanded(false);
    setDrawerOpen(false);
    navigateTo('/live-2027', 'live-2027');
  };

  const isLive2027Active = ['live-2027', 'live-2027-state', 'live-2027-constituency'].includes(activeTab);

  const isElectionsActive = ['elections', 'election', 'election-year-detail', 'constituency-result', 'by-election-detail'].includes(activeTab);
  const isPollsActive = activeTab === 'polls';

  return (
    <>
      <header className={`masthead-header ${isScrolled ? 'is-scrolled' : ''}`}>
        <div className="container masthead-inner">
          {/* Logo */}
          <button
            type="button"
            onClick={() => navigateTo('/', 'discussions')}
            className="masthead-brand"
            aria-label="The Opinar — Home"
          >
            <img src={opinarLogo} alt="" width="24" height="21" style={{ height: '21px', width: 'auto', objectFit: 'contain' }} />
            <span className="masthead-brand-text">{t('brand')}</span>
          </button>

          {/* Desktop Core Navigation Links + Live 2027 */}
          <nav className="masthead-nav" aria-label="Primary navigation">
            <button
              type="button"
              onClick={() => navigateTo('/', 'discussions')}
              className={`masthead-link ${activeTab === 'discussions' ? 'is-active' : ''}`}
            >
              {t('navFront')}
            </button>
            <button
              type="button"
              onClick={() => navigateTo('/elections/lok-sabha', 'elections')}
              className={`masthead-link ${isElectionsActive ? 'is-active' : ''}`}
            >
              {t('navElections')}
            </button>
            <button
              type="button"
              onClick={() => navigateTo('/parliament', 'parliament')}
              className={`masthead-link ${activeTab === 'parliament' ? 'is-active' : ''}`}
            >
              {t('navParliament')}
            </button>
            <button
              type="button"
              onClick={() => navigateTo('/polls', 'polls')}
              className={`masthead-link ${isPollsActive ? 'is-active' : ''}`}
            >
              {t('navPolls')}
            </button>
            <button
              type="button"
              onClick={navigateToLive2027}
              className={`masthead-link masthead-live-link ${isLive2027Active ? 'is-active' : ''}`}
              title="Live Election Update 2027"
            >
              <Live2027Icon size={26} />
              <span>{t('navLive2027')}</span>
            </button>
          </nav>

          {/* Desktop Actions: Language Toggle + Profile / Register */}
          <div className="masthead-actions">
            <div className="lang-toggle" role="group" aria-label="Language switch">
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`lang-toggle-btn ${lang === 'en' ? 'is-active' : ''}`}
                aria-pressed={lang === 'en'}
                title="English"
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('hi')}
                className={`lang-toggle-btn ${lang === 'hi' ? 'is-active' : ''}`}
                aria-pressed={lang === 'hi'}
                title="हिन्दी"
              >
                हिं
              </button>
            </div>
            {user ? (
              <div ref={dropdownRef} style={{ position: 'relative' }}>
                <button
                  type="button"
                  onClick={() => setProfileDropdownOpen((prev) => !prev)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    cursor: 'pointer',
                    backgroundColor: 'var(--paper-sheet)',
                    border: '1px solid var(--ink-black)',
                    padding: '3px 10px 3px 4px',
                    height: '36px'
                  }}
                  aria-expanded={profileDropdownOpen}
                >
                  <img
                    src={userAvatar}
                    alt=""
                    style={{ width: '26px', height: '26px', objectFit: 'cover', borderRadius: '9999px' }}
                  />
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', fontWeight: 700, color: 'var(--ink-black)', maxWidth: '100px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {userProfile?.displayName || user.email?.split('@')[0]}
                  </span>
                  {isVerifiedStreak && <StreakBadge isVerified={true} size="14px" fontSize="9px" />}
                </button>

                {profileDropdownOpen && (
                  <div
                    style={{
                      position: 'absolute',
                      top: 'calc(100% + 6px)',
                      right: 0,
                      width: '240px',
                      backgroundColor: 'var(--paper-sheet)',
                      border: '1px solid var(--ink-black)',
                      boxShadow: '0 8px 24px rgba(17, 17, 17, 0.1)',
                      padding: '12px',
                      zIndex: 240
                    }}
                  >
                    <div style={{ paddingBottom: '10px', borderBottom: '1px solid var(--rule-hairline)', marginBottom: '8px' }}>
                      <div style={{ fontFamily: 'var(--font-serif)', fontSize: '15px', fontWeight: 700 }}>
                        {userProfile?.displayName || user.email?.split('@')[0]}
                      </div>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '10px', color: 'var(--ink-slate)', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {user.email}
                      </div>
                    </div>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => { navigateTo('/admin', 'admin'); setProfileDropdownOpen(false); }}
                        className="btn-ghost"
                        style={{ width: '100%', textAlign: 'left', justifyContent: 'flex-start' }}
                      >
                        Desk Admin
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => { setProfileModalOpen(true); setProfileDropdownOpen(false); }}
                      className="btn-ghost"
                      style={{ width: '100%', textAlign: 'left', justifyContent: 'flex-start' }}
                    >
                      Edit Dossier
                    </button>
                    <button
                      type="button"
                      onClick={() => { setAvatarModalOpen(true); setProfileDropdownOpen(false); }}
                      className="btn-ghost"
                      style={{ width: '100%', textAlign: 'left', justifyContent: 'flex-start' }}
                    >
                      Portrait Avatar
                    </button>
                    <button
                      type="button"
                      onClick={() => { logout(); setProfileDropdownOpen(false); }}
                      className="btn-ghost"
                      style={{ width: '100%', textAlign: 'left', justifyContent: 'flex-start', borderTop: '1px solid var(--rule-hairline)', marginTop: '4px', paddingTop: '8px' }}
                    >
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={handleRegisterClick}
                className="masthead-register-btn"
              >
                {t('navRegister')}
              </button>
            )}
          </div>

          {/* Mobile Controls: Compact EN/हिं Toggle + Profile Icon */}
          <div className="masthead-mobile-controls" style={{ gap: '8px' }}>
            <div className="lang-toggle" role="group" aria-label="Language switch">
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`lang-toggle-btn ${lang === 'en' ? 'is-active' : ''}`}
                aria-pressed={lang === 'en'}
                title="English"
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('hi')}
                className={`lang-toggle-btn ${lang === 'hi' ? 'is-active' : ''}`}
                aria-pressed={lang === 'hi'}
                title="हिन्दी"
              >
                हिं
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                if (user) {
                  setProfileModalOpen(true);
                } else if (handleRegisterClick) {
                  handleRegisterClick();
                }
              }}
              className="masthead-icon-btn"
              aria-label={user ? 'Open profile' : 'Sign in or register'}
              title={user ? 'Profile' : 'Sign in / Register'}
            >
              {user ? (
                <img
                  src={userAvatar}
                  alt=""
                  style={{ width: '28px', height: '28px', borderRadius: '9999px', objectFit: 'cover', border: '1px solid var(--ink-black)' }}
                />
              ) : (
                <UserIcon size={20} />
              )}
            </button>
          </div>
        </div>

        {/* Subtle Sub-Tab Strip (only on Elections, Parliament, Polls) */}
        {(isElectionsActive || activeTab === 'parliament' || isPollsActive) && (() => {
          const params = new URLSearchParams(locSearch);
          const tabParam = params.get('tab');
          const viewParam = params.get('view');
          const subTabs = isElectionsActive
            ? [
                { id: 'LOK_SABHA', label: t('subLokSabha'), path: '/elections/lok-sabha', active: activeTab !== 'by-election-detail' && electionCategory === 'LOK_SABHA' },
                { id: 'ASSEMBLY', label: t('subAssembly'), path: '/elections/state', active: activeTab !== 'by-election-detail' && electionCategory === 'ASSEMBLY' },
                { id: 'MAP', label: t('subAtlas'), path: '/elections/map', active: activeTab !== 'by-election-detail' && electionCategory === 'MAP' },
                { id: 'MUNICIPAL', label: t('subMunicipal'), path: '/elections/municipal', active: activeTab !== 'by-election-detail' && electionCategory === 'MUNICIPAL' },
                { id: 'PANCHAYAT', label: t('subPanchayat'), path: '/elections/panchayats', active: activeTab !== 'by-election-detail' && electionCategory === 'PANCHAYAT' },
                { id: 'BY_ELECTION', label: t('subByElections'), path: '/elections/by-elections', active: activeTab === 'by-election-detail' || electionCategory === 'BY_ELECTION' }
              ]
            : activeTab === 'parliament'
            ? [
                { id: 'bills', label: t('subBills'), path: '/parliament', active: !tabParam || tabParam === 'bills' },
                { id: 'speeches', label: t('subSpeeches'), path: '/parliament?tab=speeches', active: tabParam === 'speeches' },
                { id: 'mlc', label: t('subMlc'), path: '/parliament?tab=mlc', active: tabParam === 'mlc' || locPath.includes('mlc') }
              ]
            : [
                { id: 'polls-live', label: t('subPublicBallots'), path: '/polls', active: activeTab === 'polls' && viewParam !== 'leaderboard' },
                { id: 'polls-leaderboard', label: t('subStandings'), path: '/polls?view=leaderboard', active: activeTab === 'polls' && viewParam === 'leaderboard' }
              ];
          const fallbackTab = isElectionsActive ? 'elections' : (activeTab === 'parliament' ? 'parliament' : null);

          return (
            <div className="masthead-subbar hide-scroll">
              <div className="container masthead-subbar-inner">
                {subTabs.map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => navigateTo(sub.path, fallbackTab)}
                    className={`masthead-subtab ${sub.active ? 'is-active' : ''}`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>
            </div>
          );
        })()}
      </header>

      {/* Mobile Slide-Over Navigation Drawer (<dialog>) */}
      <dialog
        ref={drawerRef}
        id="mobile-nav-drawer"
        className="nav-drawer"
        aria-label="Navigation menu"
        onClick={(e) => {
          if (e.target === drawerRef.current) setDrawerOpen(false);
        }}
        onCancel={(e) => {
          e.preventDefault();
          setDrawerOpen(false);
        }}
      >
        <div className="nav-drawer-sheet">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '16px', borderBottom: '1px solid var(--ink-black)', marginBottom: '8px' }}>
            <span style={{ fontFamily: 'var(--font-serif)', fontSize: '20px', fontWeight: 900 }}>The Opinar</span>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="masthead-icon-btn"
              aria-label="Close menu"
              autoFocus
            >
              <CloseIcon size={20} />
            </button>
          </div>

          <nav aria-label="Mobile sections" style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
            <button
              type="button"
              onClick={() => navigateTo('/', 'discussions')}
              className={`nav-drawer-link ${activeTab === 'discussions' ? 'is-active' : ''}`}
            >
              <span>Front Page</span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color: 'var(--ink-slate)' }}>I</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileElectionsOpen((prev) => !prev)}
              className={`nav-drawer-link ${isElectionsActive ? 'is-active' : ''}`}
              aria-expanded={mobileElectionsOpen}
            >
              <span>Elections</span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', color: 'var(--ink-slate)' }}>
                {mobileElectionsOpen ? '−' : '+'}
              </span>
            </button>
            {mobileElectionsOpen && (
              <div style={{ display: 'flex', flexDirection: 'column', paddingLeft: '14px', borderBottom: '1px solid var(--rule-hairline)', paddingBottom: '8px' }}>
                {ELECTION_TIERS.map((tier) => (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => navigateTo(tier.path, 'elections')}
                    style={{
                      minHeight: '42px',
                      background: 'none',
                      border: 'none',
                      textAlign: 'left',
                      fontFamily: 'var(--font-mono)',
                      fontSize: '11.5px',
                      letterSpacing: '0.06em',
                      textTransform: 'uppercase',
                      color: 'var(--ink-slate)',
                      cursor: 'pointer',
                      padding: '8px 4px'
                    }}
                  >
                    {tier.label}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => navigateTo('/parliament', 'parliament')}
              className={`nav-drawer-link ${activeTab === 'parliament' ? 'is-active' : ''}`}
            >
              <span>Parliament</span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color: 'var(--ink-slate)' }}>III</span>
            </button>

            <button
              type="button"
              onClick={() => navigateTo('/polls', 'polls')}
              className={`nav-drawer-link ${activeTab === 'polls' ? 'is-active' : ''}`}
            >
              <span>Polls &amp; Standings</span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color: 'var(--ink-slate)' }}>IV</span>
            </button>

            <button
              type="button"
              disabled
              aria-disabled="true"
              className="nav-drawer-link"
            >
              <span>Representatives</span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '10px' }}>Soon</span>
            </button>
          </nav>

          <div style={{ paddingTop: '20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {isAdmin && (
              <button
                type="button"
                onClick={() => navigateTo('/admin', 'admin')}
                className="btn-secondary"
                style={{ width: '100%', minHeight: '44px' }}
              >
                Desk Admin
              </button>
            )}
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => { setProfileModalOpen(true); setDrawerOpen(false); }}
                  className="btn-secondary"
                  style={{ width: '100%', minHeight: '44px' }}
                >
                  Edit Dossier
                </button>
                <button
                  type="button"
                  onClick={() => { logout(); setDrawerOpen(false); }}
                  className="btn-ghost"
                  style={{ width: '100%', minHeight: '44px', border: '1px solid var(--rule-hairline) !important' }}
                >
                  Sign Out ({user.email?.split('@')[0]})
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => { setDrawerOpen(false); if (handleRegisterClick) handleRegisterClick(); }}
                className="btn-primary"
                style={{ width: '100%', minHeight: '44px' }}
              >
                Register Voter
              </button>
            )}
          </div>
        </div>
      </dialog>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        {[
          { id: 'discussions', label: t('mobFront'), path: '/', icon: PulseIcon, active: activeTab === 'discussions' },
          { id: 'elections', label: t('mobElections'), path: '/elections/lok-sabha', icon: PillarIcon, active: isElectionsActive },
          { id: 'parliament', label: t('mobBills'), path: '/parliament', icon: BillIcon, active: activeTab === 'parliament' },
          { id: 'polls', label: t('mobPolls'), path: '/polls', icon: BallotIcon, active: isPollsActive }
        ].map((item) => {
          const IconComp = item.icon;
          return (
            <button
              key={`mob-nav-${item.id}`}
              type="button"
              onClick={() => navigateTo(item.path, item.id)}
              className={`mobile-bottom-nav-btn ${item.active ? 'is-active' : ''}`}
              aria-current={item.active ? 'page' : undefined}
            >
              <IconComp size={18} />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={navigateToLive2027}
          className={`mobile-bottom-nav-btn mobile-bottom-live-btn ${isLive2027Active ? 'is-active' : ''}`}
          aria-label="Live Election Update 2027"
        >
          <Live2027Icon size={36} />
        </button>
      </nav>

      <AvatarSelectionModal isOpen={avatarModalOpen} onClose={() => setAvatarModalOpen(false)} />
      <ProfileModal isOpen={profileModalOpen} onClose={() => setProfileModalOpen(false)} />
    </>
  );
}
