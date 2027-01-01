import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { ToastProvider } from './components/Toast';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import RegisterModal from './components/RegisterModal';
import ErrorBoundary from './components/ErrorBoundary';
import EntryPulseCard from './components/EntryPulseCard';
import PaidInternshipAd from './components/PaidInternshipAd';
import Home from './pages/Home';
import Polls from './pages/Polls';
import Leaders from './pages/Leaders';
import LeaderDetail from './pages/LeaderDetail';
import Admin from './pages/Admin';
import ElectionsHub from './pages/ElectionsHub';
import ElectionYearDetail from './pages/ElectionYearDetail';
import ConstituencyResult from './pages/ConstituencyResult';
import ByElectionDetail from './pages/ByElectionDetail';
import ParliamentHub from './pages/ParliamentHub';
import PrivacyPolicy from './pages/PrivacyPolicy';
import Live2027Hub from './pages/Live2027Hub';
import Live2027State from './pages/Live2027State';
import Live2027Constituency from './pages/Live2027Constituency';
import KalyanDombivliMunicipal from './pages/KalyanDombivliMunicipal';

const KNOWN_TABS = ['discussions', 'polls', 'directory', 'parliament', 'trending', 'admin', 'elections', 'election', 'by-elections', 'privacy-policy', 'live-2027'];

function resolveInitialRoute() {
  const defaults = {
    activeTab: 'discussions',
    selectedLeaderSlug: null,
    selectedElection: null,
    selectedByElection: null,
    selectedLive2027: null,
    electionCategory: 'LOK_SABHA',
    lastSelectedState: 'Maharashtra',
    lastSelectedYear: 2024,
    openMapOnElections: false
  };
  if (typeof window === 'undefined') return defaults;
  const path = window.location.pathname.replace(/^\/+/, '').trim();
  if (!path || path === 'discussions') return defaults;
  if (path === 'live-2027' || path.startsWith('live-2027/')) {
    const parts = path.split('/').filter(Boolean);
    const stateSlug = parts[1] || null;
    const constituencySlug = parts[2] || null;
    if (stateSlug && constituencySlug) {
      return { ...defaults, activeTab: 'live-2027-constituency', selectedLive2027: { stateSlug, constituencySlug } };
    }
    if (stateSlug) {
      return { ...defaults, activeTab: 'live-2027-state', selectedLive2027: { stateSlug } };
    }
    return { ...defaults, activeTab: 'live-2027' };
  }
  if (path === 'privacy-policy' || path.startsWith('privacy-policy/')) {
    return { ...defaults, activeTab: 'privacy-policy' };
  }
  if (path.startsWith('directory/')) {
    return { ...defaults, activeTab: 'leader-detail', selectedLeaderSlug: path.split('directory/')[1] };
  }
  if (path.startsWith('elections/lok-sabha/') || path.startsWith('election/lok-sabha/') || path.startsWith('elections/state/') || path.startsWith('election/state/')) {
    const parts = path.split('/');
    if (parts[1] === 'lok-sabha') {
      const year = parts[2];
      const stateSlug = parts[3];
      const constituencySlug = parts[4];
      if (constituencySlug) return { ...defaults, electionCategory: 'LOK_SABHA', activeTab: 'constituency-result', selectedElection: { year, stateSlug, constituencySlug, isLS: true } };
      if (year) return { ...defaults, electionCategory: 'LOK_SABHA', activeTab: 'election-year-detail', selectedElection: { year, isLS: true } };
    } else if (parts[1] === 'state') {
      const stateSlug = parts[2];
      const year = parts[3];
      const constituencySlug = parts[4];
      const state = stateSlug ? stateSlug.replace(/-/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()) : null;
      const base = { ...defaults, electionCategory: 'ASSEMBLY', lastSelectedState: state || 'Maharashtra', lastSelectedYear: year ? parseInt(year, 10) : 2024 };
      if (constituencySlug) return { ...base, activeTab: 'constituency-result', selectedElection: { year, stateSlug, constituencySlug, state, isLS: false } };
      if (year) return { ...base, activeTab: 'election-year-detail', selectedElection: { year, stateSlug, state, isLS: false } };
      return { ...base, activeTab: 'elections' };
    }
  }
  if (path.startsWith('by-elections/') || path.startsWith('elections/by-elections/')) {
    const clean = path.replace(/^elections\//, '');
    const parts = clean.split('/');
    if (parts[1] && parts[2]) return { ...defaults, activeTab: 'by-election-detail', selectedByElection: { stateSlug: parts[1], constituencySlug: parts[2] } };
    return { ...defaults, activeTab: 'elections', electionCategory: 'BY_ELECTION' };
  }
  if (['elections/municipal/kalyan-dombivli', 'election/municipal/kalyan-dombivli', 'elections/municipal/kdmc', 'election/municipal/kdmc', 'kalyan-dombivli'].includes(path)) {
    return { ...defaults, activeTab: 'kdmc-municipal', electionCategory: 'MUNICIPAL' };
  }
  if ([
    'elections', 'election', 'election/lok-sabha', 'election/state', 'election/by-elections', 'election/municipal',
    'elections/lok-sabha', 'elections/state', 'elections/by-elections', 'elections/municipal', 'municipal',
    'municipal-elections', 'by-elections', 'by-election', 'byelections', 'elections/panchayats',
    'elections/map', 'election/map', 'panchayats', 'byelection', 'bypolls'
  ].includes(path)) {
    let cat = 'LOK_SABHA';
    if (path === 'elections/map' || path === 'election/map') cat = 'MAP';
    else if (path.includes('state')) cat = 'ASSEMBLY';
    else if (path.includes('municipal')) cat = 'MUNICIPAL';
    else if (path.includes('panchayat')) cat = 'PANCHAYAT';
    else if (path.includes('by-election') || path.includes('byelection') || path.includes('bypoll')) cat = 'BY_ELECTION';
    return { ...defaults, activeTab: 'elections', electionCategory: cat, openMapOnElections: path === 'elections/map' || path === 'election/map' };
  }
  if (path === 'parliament' || path.startsWith('parliament/')) {
    return { ...defaults, activeTab: 'parliament' };
  }
  if (KNOWN_TABS.includes(path)) {
    return { ...defaults, activeTab: path };
  }
  return { ...defaults, activeTab: 'leader-detail', selectedLeaderSlug: path };
}

function AppContent() {
  const { isRegisterOpen, openRegisterModal, closeRegisterModal } = useAuth();
  const [initRoute] = useState(resolveInitialRoute);
  const [activeTab, setActiveTab] = useState(initRoute.activeTab);
  const [selectedLeaderSlug, setSelectedLeaderSlug] = useState(initRoute.selectedLeaderSlug);
  const [selectedElection, setSelectedElection] = useState(initRoute.selectedElection);
  const [selectedByElection, setSelectedByElection] = useState(initRoute.selectedByElection);
  const [selectedLive2027, setSelectedLive2027] = useState(initRoute.selectedLive2027);
  const [electionCategory, setElectionCategory] = useState(initRoute.electionCategory);
  const [lastSelectedState, setLastSelectedState] = useState(initRoute.lastSelectedState);
  const [lastSelectedYear, setLastSelectedYear] = useState(initRoute.lastSelectedYear);
  const [openMapOnElections, setOpenMapOnElections] = useState(initRoute.openMapOnElections);

  useEffect(() => {
    const parseUrlRoute = () => {
      const path = window.location.pathname.replace(/^\/+/, '').trim();

      const canonicalHref = path ? `https://www.opinar.in/${path}` : 'https://www.opinar.in/';
      let canonicalLink = document.querySelector('link[rel="canonical"]');
      if (!canonicalLink) {
        canonicalLink = document.createElement('link');
        canonicalLink.setAttribute('rel', 'canonical');
        document.head.appendChild(canonicalLink);
      }
      canonicalLink.setAttribute('href', canonicalHref);

      if (!path || path === 'discussions') {
        setActiveTab('discussions');
        setSelectedLeaderSlug(null);
        setSelectedElection(null);
        document.title = 'The Opinar Gazette | Public Voice & Electoral Chronicle';
      } else if (path === 'live-2027' || path.startsWith('live-2027/')) {
        const parts = path.split('/').filter(Boolean);
        const stateSlug = parts[1] || null;
        const constituencySlug = parts[2] || null;
        setSelectedLeaderSlug(null);
        setSelectedElection(null);
        setSelectedByElection(null);
        if (stateSlug && constituencySlug) {
          setSelectedLive2027({ stateSlug, constituencySlug });
          setActiveTab('live-2027-constituency');
        } else if (stateSlug) {
          setSelectedLive2027({ stateSlug });
          setActiveTab('live-2027-state');
        } else {
          setSelectedLive2027(null);
          setActiveTab('live-2027');
        }
      } else if (path === 'privacy-policy' || path.startsWith('privacy-policy/')) {
        setActiveTab('privacy-policy');
        setSelectedLeaderSlug(null);
        setSelectedElection(null);
        document.title = 'Privacy Policy & Terms of Service | The Opinar Gazette';
      } else if (path.startsWith('directory/')) {
        const slug = path.split('directory/')[1];
        setSelectedLeaderSlug(slug);
        setActiveTab('leader-detail');
      } else if (path.startsWith('elections/lok-sabha/') || path.startsWith('election/lok-sabha/') || path.startsWith('elections/state/') || path.startsWith('election/state/')) {
        const parts = path.split('/');
        if (parts[1] === 'lok-sabha') {
          setElectionCategory('LOK_SABHA');
          const year = parts[2];
          const stateSlug = parts[3];
          const constituencySlug = parts[4];
          if (constituencySlug) {
            setSelectedElection({ year, stateSlug, constituencySlug, isLS: true });
            setActiveTab('constituency-result');
          } else if (year) {
            setSelectedElection({ year, isLS: true });
            setActiveTab('election-year-detail');
          }
        } else if (parts[1] === 'state') {
          setElectionCategory('ASSEMBLY');
          const stateSlug = parts[2];
          const year = parts[3];
          const constituencySlug = parts[4];
          const state = stateSlug ? stateSlug.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase()) : null;
          if (state) setLastSelectedState(state);
          if (year) setLastSelectedYear(parseInt(year, 10));
          if (constituencySlug) {
            setSelectedElection({ year, stateSlug, constituencySlug, state, isLS: false });
            setActiveTab('constituency-result');
          } else if (year) {
            setSelectedElection({ year, stateSlug, state, isLS: false });
            setActiveTab('election-year-detail');
          } else {
            setActiveTab('elections');
            setSelectedElection(null);
            setSelectedByElection(null);
          }
        }
      } else if (path.startsWith('by-elections/') || path.startsWith('elections/by-elections/')) {
        const clean = path.replace(/^elections\//, '');
        const parts = clean.split('/');
        const stateSlug = parts[1];
        const constituencySlug = parts[2];
        if (stateSlug && constituencySlug) {
          setSelectedByElection({ stateSlug, constituencySlug });
          setActiveTab('by-election-detail');
        } else {
          setElectionCategory('BY_ELECTION');
          setActiveTab('elections');
          setSelectedElection(null);
          setSelectedByElection(null);
        }
      } else if (
        path === 'elections/municipal/kalyan-dombivli' ||
        path === 'election/municipal/kalyan-dombivli' ||
        path === 'elections/municipal/kdmc' ||
        path === 'election/municipal/kdmc' ||
        path === 'kalyan-dombivli'
      ) {
        setElectionCategory('MUNICIPAL');
        setSelectedLeaderSlug(null);
        setSelectedElection(null);
        setSelectedByElection(null);
        setActiveTab('kdmc-municipal');
      } else if (
        path === 'elections' ||
        path === 'election' ||
        path === 'election/lok-sabha' ||
        path === 'election/state' ||
        path === 'election/by-elections' ||
        path === 'election/municipal' ||
        path === 'elections/lok-sabha' ||
        path === 'elections/state' ||
        path === 'elections/by-elections' ||
        path === 'elections/municipal' ||
        path === 'municipal' ||
        path === 'municipal-elections' ||
        path === 'by-elections' ||
        path === 'by-election' ||
        path === 'byelections' ||
        path === 'elections/panchayats' ||
        path === 'elections/map' ||
        path === 'election/map' ||
        path === 'panchayats' ||
        path === 'byelection' ||
        path === 'bypolls'
      ) {
        if (path === 'elections/map' || path === 'election/map') setElectionCategory('MAP');
        else if (path.includes('state')) setElectionCategory('ASSEMBLY');
        else if (path.includes('municipal')) setElectionCategory('MUNICIPAL');
        else if (path.includes('panchayat')) setElectionCategory('PANCHAYAT');
        else if (path.includes('by-election') || path.includes('byelection') || path.includes('bypoll')) setElectionCategory('BY_ELECTION');
        else setElectionCategory('LOK_SABHA');
        setOpenMapOnElections(path === 'elections/map' || path === 'election/map');
        setActiveTab('elections');
        setSelectedElection(null);
        setSelectedByElection(null);
      } else if (path === 'parliament' || path.startsWith('parliament/')) {
        setActiveTab('parliament');
        setSelectedLeaderSlug(null);
        setSelectedElection(null);
        setOpenMapOnElections(false);
        document.title = 'Parliament & State Assembly Bills | The Opinar Gazette';
      } else if (KNOWN_TABS.includes(path)) {
        setActiveTab(path);
        setSelectedLeaderSlug(null);
        setSelectedElection(null);
        document.title = `The Opinar Gazette • ${path.toUpperCase()}`;
      } else {
        setSelectedLeaderSlug(path);
        setActiveTab('leader-detail');
      }
    };

    parseUrlRoute();

    const handlePopState = () => parseUrlRoute();
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleSelectLeader = (leaderIdOrSlug) => {
    const cleanSlug = String(leaderIdOrSlug).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-');
    setSelectedLeaderSlug(cleanSlug);
    setActiveTab('leader-detail');
    window.history.pushState({}, '', `/directory/${cleanSlug}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectByElection = (stateSlug, constituencySlug) => {
    setSelectedByElection({ stateSlug, constituencySlug });
    setActiveTab('by-election-detail');
    window.history.pushState({}, '', `/by-elections/${stateSlug}/${constituencySlug}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToByElections = () => {
    setSelectedByElection(null);
    setElectionCategory('BY_ELECTION');
    setActiveTab('elections');
    window.history.pushState({}, '', '/elections/by-elections');
  };

  const handleTabChange = (tab) => {
    setSelectedLeaderSlug(null);
    setSelectedElection(null);
    setSelectedByElection(null);
    setActiveTab(tab);
    const newPath = tab === 'discussions' ? '/' : `/${tab}`;
    window.history.pushState({}, '', newPath);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectYear = (year, isLS = true, state = null) => {
    setSelectedElection({ year, isLS, state });
    setActiveTab('election-year-detail');
    if (isLS) {
      setElectionCategory('LOK_SABHA');
      setLastSelectedYear(year);
      window.history.pushState({}, '', `/elections/lok-sabha/${year}`);
    } else {
      setElectionCategory('ASSEMBLY');
      if (state) setLastSelectedState(state);
      setLastSelectedYear(year);
      const stateSlug = state.replace(/&/g, 'and').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      window.history.pushState({}, '', `/elections/state/${stateSlug}/${year}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackFromElection = () => {
    const isStateAssembly = selectedElection?.isLS === false || electionCategory === 'ASSEMBLY';
    setSelectedElection(null);
    setActiveTab('elections');
    const path = isStateAssembly ? '/elections/state' : '/elections/lok-sabha';
    window.history.pushState({}, '', path);
  };

  const handleSelectConstituency = (year, stateSlug, constituencySlug, isLSParam, stateParam, docIdParam) => {
    const resolvedIsLS = typeof isLSParam === 'boolean' ? isLSParam : (electionCategory !== 'ASSEMBLY');
    setSelectedElection({ year, stateSlug, constituencySlug, isLS: resolvedIsLS, state: stateParam, docId: docIdParam });
    setActiveTab('constituency-result');
    const url = resolvedIsLS
      ? `/elections/lok-sabha/${year}/${stateSlug}/${constituencySlug}`
      : `/elections/state/${stateSlug}/${year}/${constituencySlug}`;
    window.history.pushState({}, '', url);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigatePath = (targetPath) => {
    const cleanTarget = targetPath.startsWith('/') ? targetPath : `/${targetPath}`;
    if (window.location.pathname + window.location.search === cleanTarget) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    window.history.pushState({}, '', cleanTarget);
    window.dispatchEvent(new Event('popstate'));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--paper-canvas)' }}>
      <Navbar
        activeTab={activeTab}
        electionCategory={electionCategory}
        setActiveTab={handleTabChange}
        onNavigatePath={handleNavigatePath}
        onSelectLeader={handleSelectLeader}
        openRegisterModal={openRegisterModal}
      />

      <main style={{ flex: 1 }}>
        <ErrorBoundary>
          {activeTab === 'discussions' && <Home openRegisterModal={openRegisterModal} />}
            {activeTab === 'polls' && <Polls />}
            {activeTab === 'directory' && <Leaders onSelectLeader={handleSelectLeader} />}
            {activeTab === 'parliament' && <ParliamentHub />}
            {activeTab === 'elections' && (
              <ElectionsHub
                onSelectYear={handleSelectYear}
                initialType={electionCategory}
                initialSelectedState={lastSelectedState}
                initialSelectedYear={lastSelectedYear}
                initialMapOpen={openMapOnElections}
                onTypeChange={setElectionCategory}
                onStateChange={setLastSelectedState}
                onYearChange={setLastSelectedYear}
                onSelectConstituency={handleSelectConstituency}
                onSelectByElection={handleSelectByElection}
                onSelectLeader={handleSelectLeader}
              />
            )}

            {activeTab === 'by-election-detail' && selectedByElection && (
              <ByElectionDetail
                stateSlug={selectedByElection.stateSlug}
                constituencySlug={selectedByElection.constituencySlug}
                onBack={handleBackToByElections}
              />
            )}

            {activeTab === 'election-year-detail' && selectedElection?.year && (
              <ElectionYearDetail
                year={selectedElection.year}
                isLS={selectedElection.isLS}
                state={selectedElection.state}
                onBack={handleBackFromElection}
                onSelectConstituency={handleSelectConstituency}
              />
            )}

            {activeTab === 'constituency-result' && selectedElection?.constituencySlug && (
              <ConstituencyResult
                year={selectedElection.year}
                stateSlug={selectedElection.stateSlug}
                constituencySlug={selectedElection.constituencySlug}
                isLS={selectedElection.isLS !== false}
                docId={selectedElection.docId}
                onBack={() => handleSelectYear(selectedElection.year, selectedElection.isLS !== false, selectedElection.state || (selectedElection.stateSlug ? selectedElection.stateSlug.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase()) : null))}
              />
            )}

            {activeTab === 'leader-detail' && selectedLeaderSlug && (
              <LeaderDetail
                leaderId={selectedLeaderSlug}
                openRegisterModal={openRegisterModal}
                onBack={() => handleTabChange('directory')}
              />
            )}
            {activeTab === 'admin' && <Admin />}
            {activeTab === 'privacy-policy' && <PrivacyPolicy />}
            {activeTab === 'live-2027' && (
              <Live2027Hub
                onSelectState={(stateSlug) => handleNavigatePath(`/live-2027/${stateSlug}`)}
              />
            )}
            {activeTab === 'live-2027-state' && selectedLive2027?.stateSlug && (
              <Live2027State
                stateSlug={selectedLive2027.stateSlug}
                onBack={() => handleNavigatePath('/live-2027')}
                onSelectConstituency={(stateSlug, constituencySlug) =>
                  handleNavigatePath(`/live-2027/${stateSlug}/${constituencySlug}`)
                }
              />
            )}
            {activeTab === 'live-2027-constituency' && selectedLive2027?.stateSlug && selectedLive2027?.constituencySlug && (
              <Live2027Constituency
                stateSlug={selectedLive2027.stateSlug}
                constituencySlug={selectedLive2027.constituencySlug}
                onBack={() => handleNavigatePath(`/live-2027/${selectedLive2027.stateSlug}`)}
                onBackToHub={() => handleNavigatePath('/live-2027')}
                onSelectNearby={(stSlug, csSlug) => handleNavigatePath(`/live-2027/${stSlug}/${csSlug}`)}
                onOpen2022Result={(yr, stSlug, csSlug, stName) =>
                  handleSelectConstituency(yr, stSlug, csSlug, false, stName)
                }
              />
            )}
            {activeTab === 'kdmc-municipal' && (
              <KalyanDombivliMunicipal onNavigate={handleNavigatePath} />
            )}
        </ErrorBoundary>
      </main>

      {!(activeTab === 'elections' && electionCategory === 'MAP') && activeTab !== 'privacy-policy' && activeTab !== 'admin' && (
        <div className="container">
          <PaidInternshipAd
            key={`pi-${activeTab}:${selectedElection?.constituencySlug || selectedLive2027?.constituencySlug || selectedLive2027?.stateSlug || selectedLeaderSlug || ''}`}
            variant={activeTab === 'discussions' || activeTab === 'live-2027' ? 'certificate' : 'referral'}
          />
        </div>
      )}

      {!(activeTab === 'elections' && electionCategory === 'MAP') && (
        <Footer onNavigatePath={handleNavigatePath} />
      )}

      <RegisterModal isOpen={isRegisterOpen} onClose={closeRegisterModal} />
      <EntryPulseCard />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <AuthProvider>
          <ToastProvider>
            <AppContent />
          </ToastProvider>
        </AuthProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
