import { Helmet } from 'react-helmet-async';
import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../api/client';
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine, ResponsiveContainer } from 'recharts';
import List from 'lucide-react/dist/esm/icons/list';
import ChevronDown from 'lucide-react/dist/esm/icons/chevron-down';
import TrendingUp from 'lucide-react/dist/esm/icons/trending-up';
import CircleDot from 'lucide-react/dist/esm/icons/circle-dot';
import BarChart3 from 'lucide-react/dist/esm/icons/bar-chart-3';
import PieChartIcon from 'lucide-react/dist/esm/icons/pie-chart';
import { getVibrantPartyColor } from '../utils/party_utils';
import PartyBadge from '../components/PartyBadge';
import ChamberHemicycle from '../components/ChamberHemicycle';
import LokSabhaMultiCycleChart from '../components/LokSabhaMultiCycleChart';
import localStateMetadata from '../data/state_elections_metadata.json';
import localLokSabhaMetadata from '../data/lok_sabha_metadata.json';
import ByElectionsView from '../components/ByElectionsView';
import MunicipalView from '../components/MunicipalView';
import PanchayatView from '../components/PanchayatView';
import IndiaMapExplorer from '../components/IndiaMapExplorer';

const META_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const readMetaCache = (key) => {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.data)) return null;
    if ((Date.now() - (parsed.ts || 0)) > META_CACHE_TTL_MS) return null;
    return parsed.data;
  } catch {
    return null;
  }
};
const writeMetaCache = (key, data) => {
  try {
    sessionStorage.setItem(key, JSON.stringify({ ts: Date.now(), data }));
  } catch {
    // ignore storage quota errors
  }
};

const historicalStateMap = {
  'madras': 'Tamil Nadu',
  'mysore': 'Karnataka',
  'orissa': 'Odisha',
  'pondicherry': 'Puducherry',
  'uttaranchal': 'Uttarakhand',
  'jammu and kashmir': 'Jammu & Kashmir'
};

const normalizeStateName = (name) => {
  if (!name) return '';
  const clean = name.replace(/_/g, ' ').trim();
  return historicalStateMap[clean.toLowerCase()] || clean;
};

const stateToSlug = (stateName) => {
  if (!stateName) return 'maharashtra';
  const norm = normalizeStateName(stateName);
  return norm.replace(/&/g, 'and').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
};

const formattedLocalLS = (localLokSabhaMetadata || []).map(d => {
  const pw = d.party_wins || d.partyWins || {};
  const incSeats = (pw['INC'] || 0) + (pw['INC(I)'] || 0) + (pw['INC(R)'] || 0);
  const bjpSeats = (pw['BJP'] || 0) + (pw['BJS'] || 0);
  const total = d.total_seats || d.totalSeats || 543;
  const othersSeats = total - incSeats - bjpSeats;
  return {
    ...d,
    total_seats: total,
    party_wins: pw,
    INC: incSeats,
    BJP: bjpSeats,
    Others: othersSeats > 0 ? othersSeats : 0
  };
});

export default function ElectionsHub({
  onSelectYear,
  initialType = 'LOK_SABHA',
  initialSelectedState = 'Maharashtra',
  initialSelectedYear = 2024,
  initialMapOpen = false,
  onTypeChange,
  onStateChange,
  onYearChange,
  onSelectConstituency,
  onSelectByElection,
  onSelectLeader
}) {
  const [electionType, setElectionType] = useState(initialType || 'LOK_SABHA');
  const [showInteractiveMap, setShowInteractiveMap] = useState(Boolean(initialMapOpen));

  useEffect(() => {
    setShowInteractiveMap(Boolean(initialMapOpen));
  }, [initialMapOpen]);

  useEffect(() => {
    if (initialType && initialType !== electionType) {
      setElectionType(initialType);
    }
  }, [initialType]);

  const [activeYearLS, setActiveYearLS] = useState(2024);
  const [historicalData, setHistoricalData] = useState(formattedLocalLS);

  const [selectedYearAS, setSelectedYearAS] = useState(initialSelectedYear || 2024);
  const [selectedState, setSelectedState] = useState(() => normalizeStateName(initialSelectedState) || 'Maharashtra');

  useEffect(() => {
    if (initialSelectedState) {
      const norm = normalizeStateName(initialSelectedState);
      if (norm && norm !== selectedState) {
        setSelectedState(norm);
      }
    }
  }, [initialSelectedState]);

  const [stateElectionData, setStateElectionData] = useState(localStateMetadata || []);
  const [sittingLeaders, setSittingLeaders] = useState([]);
  const [stateTotalLeaders, setStateTotalLeaders] = useState(0);

  useEffect(() => {
    if (electionType === 'ASSEMBLY' && selectedState) {
      let active = true;
      api.getLeaders({ state: selectedState === 'Jammu & Kashmir' ? 'Jammu and Kashmir' : selectedState, limit: 12 })
        .then(res => {
          if (!active) return;
          const list = res?.leaders || (Array.isArray(res) ? res : []);
          setSittingLeaders(list);
          setStateTotalLeaders(res?.total || list.length);
        })
        .catch(() => {});
      return () => { active = false; };
    }
  }, [electionType, selectedState]);

  const [yearDropdownOpen, setYearDropdownOpen] = useState(false);
  const [stateDropdownOpen, setStateDropdownOpen] = useState(false);
  const [chartMode, setChartMode] = useState('trajectory'); // trajectory | hemicycle | bars | donut
  const [yearRange, setYearRange] = useState('1952-2024'); // 1952-2024 | 1989-2024 | 2014-2024
  const [pinnedYear, setPinnedYear] = useState(null);
  const [visibleSeries, setVisibleSeries] = useState(['BJP', 'INC', 'Others']);
  const scrollRef = React.useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (!e.target.closest?.('.election-dropdown-container')) {
        setYearDropdownOpen(false);
        setStateDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Lok Sabha (18 cycles) & State Assembly (401 cycles) metadata are served directly
  // from bundled local JSON to avoid ~419 Firestore reads on every uncached visit.

  const availableYearsAS = useMemo(() => {
    const set = new Set();
    stateElectionData.forEach(d => {
      const y = d.year || d.Year;
      if (y) set.add(y);
    });
    return Array.from(set).sort((a, b) => b - a);
  }, [stateElectionData]);

  const allStatesWithLatestYear = useMemo(() => {
    const map = new Map();
    stateElectionData.forEach(d => {
      const norm = normalizeStateName(d.state || d.State);
      const y = d.year || d.Year;
      if (norm && y) {
        if (!map.has(norm) || y > map.get(norm)) {
          map.set(norm, y);
        }
      }
    });
    return Array.from(map.entries())
      .map(([name, latestYear]) => ({ name, latestYear }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [stateElectionData]);

  const availableStatesForYear = useMemo(() => {
    const statesInYear = new Set();
    stateElectionData.forEach(d => {
      const y = d.year || d.Year;
      if (y === selectedYearAS) {
        const norm = normalizeStateName(d.state || d.State);
        if (norm) statesInYear.add(norm);
      }
    });
    return Array.from(statesInYear).sort();
  }, [stateElectionData, selectedYearAS]);

  useEffect(() => {
    if (!selectedState || stateElectionData.length === 0) return;
    if (availableStatesForYear.length > 0 && !availableStatesForYear.includes(selectedState)) {
      const targetNorm = normalizeStateName(selectedState).toLowerCase().trim();
      const stElections = stateElectionData
        .filter(d => normalizeStateName(d.state || d.State).toLowerCase() === targetNorm)
        .map(d => d.year || d.Year)
        .filter(Boolean)
        .sort((a, b) => b - a);
      if (stElections.length > 0 && !stElections.includes(selectedYearAS)) {
        setSelectedYearAS(stElections[0]);
        onYearChange?.(stElections[0]);
      }
    }
  }, [selectedState, stateElectionData, availableStatesForYear, selectedYearAS, onYearChange]);

  const handleYearSelect = (year) => {
    setSelectedYearAS(year);
    onYearChange?.(year);
    setYearDropdownOpen(false);

    const statesInYear = [];
    stateElectionData.forEach(d => {
      if ((d.year || d.Year) === year) {
        const norm = normalizeStateName(d.state || d.State);
        if (norm && !statesInYear.includes(norm)) statesInYear.push(norm);
      }
    });
    if (statesInYear.length > 0 && !statesInYear.includes(selectedState)) {
      setSelectedState(statesInYear[0]);
      onStateChange?.(statesInYear[0]);
    }
  };

  const handleStateSelect = (st) => {
    setSelectedState(st);
    onStateChange?.(st);
    setStateDropdownOpen(false);

    const targetNorm = (st || '').toLowerCase().trim();
    const stElections = stateElectionData
      .filter(d => normalizeStateName(d.state || d.State).toLowerCase() === targetNorm)
      .map(d => d.year || d.Year)
      .filter(Boolean)
      .sort((a, b) => b - a);

    if (stElections.length > 0 && !stElections.includes(selectedYearAS)) {
      setSelectedYearAS(stElections[0]);
      onYearChange?.(stElections[0]);
    }
  };

  const handleTypeSwitch = (typeId) => {
    setElectionType(typeId);
    onTypeChange?.(typeId);
    if (typeId === 'MAP') window.history.pushState({}, '', '/elections/map');
    else if (typeId === 'LOK_SABHA') window.history.pushState({}, '', '/elections/lok-sabha');
    else if (typeId === 'ASSEMBLY') window.history.pushState({}, '', '/elections/state');
    else if (typeId === 'BY_ELECTION') window.history.pushState({}, '', '/elections/by-elections');
    else if (typeId === 'MUNICIPAL') window.history.pushState({}, '', '/elections/municipal');
    else if (typeId === 'PANCHAYAT') window.history.pushState({}, '', '/elections/panchayats');
  };

  const stateDocs = useMemo(() => {
    const target = (selectedState || '').toLowerCase().trim();
    return stateElectionData.filter(d => normalizeStateName(d.state).toLowerCase() === target);
  }, [stateElectionData, selectedState]);

  const maxStateSeats = stateDocs.reduce((max, d) => Math.max(max, d.totalSeats || d.total_seats || 0), 0);

  const filteredStateData = useMemo(() => {
    const map = {};
    stateDocs.forEach(d => {
      const y = d.year || d.Year;
      const total = d.totalSeats || d.total_seats || 0;
      if (y && total >= Math.max(15, maxStateSeats * 0.4)) {
        if (!map[y] || (map[y].totalSeats || map[y].total_seats || 0) < total) {
          map[y] = d;
        }
      }
    });

    return Object.values(map)
      .sort((a, b) => (a.year || a.Year) - (b.year || b.Year))
      .map(d => {
        const total = d.totalSeats || d.total_seats || 0;
        const pw = d.partyWins || d.party_wins || {};
        const inc = (pw['INC'] || 0) + (pw['INC(I)'] || 0) + (pw['INC(R)'] || 0);
        const bjp = (pw['BJP'] || 0) + (pw['BJS'] || 0);
        const rest = total - inc - bjp;
        return {
          ...d,
          year: d.year || d.Year,
          total_seats: total,
          party_wins: pw,
          INC: inc,
          BJP: bjp,
          Others: rest > 0 ? rest : 0
        };
      });
  }, [stateDocs, maxStateSeats]);

  const isLS = electionType === 'LOK_SABHA';
  const isAS = electionType === 'ASSEMBLY';
  const currentData = isLS ? historicalData : (isAS ? filteredStateData : []);

  const activeYearAS = useMemo(() => {
    if (filteredStateData.find(d => d.year === selectedYearAS)) return selectedYearAS;
    if (selectedYearAS === 2026) return 2026;
    if (filteredStateData.length > 0) return filteredStateData[filteredStateData.length - 1].year;
    return selectedYearAS;
  }, [selectedYearAS, filteredStateData]);

  const activeYear = isLS ? activeYearLS : activeYearAS;
  const setActiveYearFunc = (year) => {
    if (isLS) setActiveYearLS(year);
    else handleYearSelect(year);
  };

  const getAllParties = (year) => {
    const yearData = currentData.find(d => d.year === year);
    if (!yearData || !yearData.party_wins) return [];
    return Object.entries(yearData.party_wins)
      .filter(([, seats]) => Number(seats) > 0)
      .map(([party, seats]) => ({ party, seats: Number(seats), total: yearData.total_seats }))
      .sort((a, b) => b.seats - a.seats);
  };

  const getTopParties = (year) => getAllParties(year).slice(0, 10);

  const allPartiesForYear = getAllParties(activeYear);
  const topParties = allPartiesForYear.slice(0, 10);

  const LS_SERIES_DEFS = useMemo(() => ([
    { id: 'BJP', label: 'BJP / BJS', color: '#F97316', dash: undefined, width: 2.6, keys: ['BJP', 'BJS'] },
    { id: 'INC', label: 'INC', color: '#0284C7', dash: '7 3', width: 2.2, keys: ['INC', 'INC(I)', 'INC(R)'] },
    { id: 'SP', label: 'SP', color: '#DC2626', dash: undefined, width: 2.0, keys: ['SP'] },
    { id: 'BSP', label: 'BSP', color: '#7C3AED', dash: undefined, width: 2.0, keys: ['BSP'] },
    { id: 'TMC', label: 'TMC', color: '#10B981', dash: undefined, width: 2.0, keys: ['AITC', 'TMC'] },
    { id: 'DMK', label: 'DMK', color: '#B91C1C', dash: '4 2', width: 2.0, keys: ['DMK'] },
    { id: 'AIADMK', label: 'AIADMK', color: '#16A34A', dash: '4 2', width: 2.0, keys: ['AIADMK', 'ADMK'] },
    { id: 'LEFT', label: 'LEFT', color: '#991B1B', dash: '3 3', width: 1.9, keys: ['CPI', 'CPM', 'CPI(M)'] },
    { id: 'Others', label: 'Regional & Others', color: '#64748B', dash: '2 3', width: 1.8, keys: null }
  ]), []);

  const enrichedChartData = useMemo(() => {
    const startYear = yearRange === '2014-2024' ? 2014 : yearRange === '1989-2024' ? 1989 : 0;
    return currentData
      .filter(d => !isLS || !startYear || Number(d.year) >= startYear)
      .map(d => {
        const pw = d.party_wins || {};
        const sumKeys = (keys) => keys.reduce((s, k) => s + (Number(pw[k]) || 0), 0);
        return {
          ...d,
          SP: sumKeys(['SP']),
          BSP: sumKeys(['BSP']),
          TMC: sumKeys(['AITC', 'TMC']),
          DMK: sumKeys(['DMK']),
          AIADMK: sumKeys(['AIADMK', 'ADMK']),
          LEFT: sumKeys(['CPI', 'CPM', 'CPI(M)'])
        };
      });
  }, [currentData, isLS, yearRange]);

  const toggleSeries = (id) => {
    setVisibleSeries(prev => {
      if (prev.includes(id)) return prev.length > 1 ? prev.filter(x => x !== id) : prev;
      return [...prev, id];
    });
  };

  const HEADER_META = {
    MAP: {
      title: 'Cartographic Electoral Atlas of India',
      deck: 'Engraved constituency polygons across 543 Parliamentary Seats, 36 States & Union Territories, and 700+ Administrative Districts.'
    },
    LOK_SABHA: {
      title: 'Lok Sabha General Elections Chronicle (1952–2024)',
      deck: 'Seventy-two years of Union parliamentary seat distributions, majority thresholds, and constituency returns across 18 General Elections.'
    },
    ASSEMBLY: {
      title: `${selectedState || 'State'} Vidhan Sabha Legislative Archives`,
      deck: 'Historical State Legislative Assembly election cycles, party tallies, and sitting constituency representatives.'
    },
    MUNICIPAL: {
      title: 'Municipal Corporations & Urban Local Body Register',
      deck: '74th Constitutional Amendment civic returns across Mahanagar Palikas, Nagar Palikas, ward distributions, and mayoral majorities.'
    },
    PANCHAYAT: {
      title: 'Panchayati Raj & Zilla Parishad Rural Tiers',
      deck: '73rd Constitutional Amendment three-tier rural local self-governance across Zilla Parishads, Block Samitis, and Gram Panchayats.'
    },
    BY_ELECTION: {
      title: 'Parliamentary & Assembly By-Elections Chronicle',
      deck: 'Official Election Commission returns, victory margins, and scheduled special bypolls across Lok Sabha and Vidhan Sabha seats.'
    }
  };

  const activeMeta = HEADER_META[electionType] || HEADER_META.LOK_SABHA;

  return (
    <div
      className={(electionType === 'MAP' || electionType === 'PANCHAYAT') ? 'map-fullbleed-wrap' : 'container page-main-container'}
      style={(electionType === 'MAP' || electionType === 'PANCHAYAT')
        ? { width: '100%', padding: 0, margin: 0 }
        : { padding: '18px 28px 64px' }}
    >
      <Helmet>
        <title>
          {electionType === 'MAP'
            ? 'Interactive Political & Administrative Map of India | Opinar'
            : electionType === 'LOK_SABHA'
            ? 'Lok Sabha Election Results (1952–2024): General Elections Timeline & Party Tally | The Opinar Gazette'
            : electionType === 'ASSEMBLY'
            ? `${selectedState || 'State'} Assembly Election Results (1952–2026): Vidhan Sabha Seat Breakdowns | The Opinar Gazette`
            : electionType === 'BY_ELECTION'
            ? 'Live By-Election Radar India (2024–2026): Assembly & Lok Sabha Bypolls | The Opinar Gazette'
            : 'Municipal Election Results India (1952–2026): Mahanagar Palika, Wards & Mayors | The Opinar Gazette'}
        </title>
        <meta
          name="description"
          content={electionType === 'MAP'
            ? 'Zoomable interactive India map with Lok Sabha, Vidhan Sabha, States, Municipal Bodies, Districts, and Sub-Division/Block boundaries.'
            : electionType === 'LOK_SABHA'
            ? 'Explore official Lok Sabha parliamentary election results across 543 constituencies from 1952 to 2024. View party vote shares, majorities, and historical winning trends on Opinar.'
            : electionType === 'ASSEMBLY'
            ? `Historical and live Vidhan Sabha assembly election results in ${selectedState || 'State'} across all constituencies since 1952.`
            : electionType === 'BY_ELECTION'
            ? 'Live tracking of Indian by-elections, candidate nominations, voter turnouts, and margins across key parliamentary and assembly seats.'
            : 'Explore municipal corporation and local body elections across Mumbai BMC, Delhi MCD, Kolkata KMC, and urban councils.'}
        />
        <link
          rel="canonical"
          href={electionType === 'MAP'
            ? 'https://www.opinar.in/elections/map'
            : electionType === 'LOK_SABHA'
            ? 'https://www.opinar.in/elections/lok-sabha'
            : electionType === 'ASSEMBLY'
            ? `https://www.opinar.in/elections/state/${stateToSlug(selectedState)}`
            : electionType === 'BY_ELECTION'
            ? 'https://www.opinar.in/elections/by-elections'
            : 'https://www.opinar.in/elections/municipal'}
        />
        <meta property="og:title" content={`${activeMeta.title} | The Opinar Gazette`} />
        <meta property="og:description" content={activeMeta.deck} />
        <meta property="og:type" content="website" />
      </Helmet>

      {/* Compact single-line H1 for SEO (zero extra box/clutter, hidden on full-screen Map & Panchayati Raj) */}
      {electionType !== 'MAP' && electionType !== 'PANCHAYAT' && (
        <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: '18px', fontWeight: 800, color: 'var(--ink-black)', margin: '0 0 12px 0', lineHeight: 1.2 }}>
          {activeMeta.title}
        </h1>
      )}

      {(electionType === 'MAP' || showInteractiveMap) && (
        <IndiaMapExplorer
          initialLayer={electionType === 'PANCHAYAT' ? 'districts' : (electionType === 'ASSEMBLY' ? 'states' : 'ls')}
          dark={false}
          defaultState={isAS ? selectedState : ''}
          fullScreen={electionType === 'MAP'}
        />
      )}

      {electionType === 'MUNICIPAL' && <MunicipalView />}

      {electionType === 'PANCHAYAT' && <PanchayatView />}

      {electionType === 'BY_ELECTION' && (
        <ByElectionsView
          defaultLevel="ALL"
          onSelectConstituency={onSelectConstituency}
          onSelectYear={onSelectYear}
          onSelectByElection={onSelectByElection}
        />
      )}

      {(isLS || isAS) && (
        <>
          {isLS ? (
            <LokSabhaMultiCycleChart data={currentData} />
          ) : (
          /* HISTORICAL SEAT SHARE LINE CHART */
          <div className="gazette-card" style={{ padding: '24px 26px', marginBottom: '26px', borderTop: '2px solid var(--ink-black)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px', flexWrap: 'wrap', gap: '16px', paddingBottom: '12px', borderBottom: '1px solid var(--rule-hairline)' }}>
              <div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '10.5px', color: 'var(--ink-pewter)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                  STATISTICAL CHRONOLOGY • SEAT DISTRIBUTION CURVE
                </div>
                <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '21px', fontWeight: 800, margin: '2px 0 0 0' }}>
                  {isLS ? 'All-Time Lok Sabha Seat Trajectory (1952–2024)' : `${selectedState} Vidhan Sabha Historical Trajectory`}
                </h2>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                {isLS && (
                  <div role="tablist" aria-label="Visualization mode" style={{ display: 'inline-flex', border: '1px solid #111111', backgroundColor: '#FFFFFF' }}>
                    {[
                      { id: 'trajectory', label: 'Trajectory', Icon: TrendingUp },
                      { id: 'hemicycle', label: 'Hemicycle', Icon: CircleDot },
                      { id: 'bars', label: 'Bars', Icon: BarChart3 },
                      { id: 'donut', label: 'Donut', Icon: PieChartIcon }
                    ].map(({ id, label, Icon }) => {
                      const active = chartMode === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          title={label}
                          aria-label={label}
                          onClick={() => setChartMode(id)}
                          style={{
                            width: '32px',
                            height: '30px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            border: 'none',
                            borderRight: id !== 'donut' ? '1px solid #E5E5E5' : 'none',
                            backgroundColor: active ? '#111111' : 'transparent',
                            color: active ? '#FFFFFF' : '#525252',
                            cursor: 'pointer'
                          }}
                        >
                          <Icon size={14} />
                        </button>
                      );
                    })}
                  </div>
                )}

                {isAS && (
                <div className="election-dropdown-container" style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', position: 'relative', zIndex: 50 }}>
                  {/* YEAR SELECTOR */}
                  <div style={{ position: 'relative' }}>
                    <button
                      type="button"
                      onClick={() => { setYearDropdownOpen(!yearDropdownOpen); setStateDropdownOpen(false); }}
                      className="btn-secondary"
                      style={{ minWidth: '138px', justifyContent: 'space-between' }}
                    >
                      <span>YEAR: <strong>{selectedYearAS}</strong></span>
                      <ChevronDown size={14} />
                    </button>
                    {yearDropdownOpen && (
                      <div className="election-dropdown-menu hide-scroll" style={{ position: 'absolute', top: 'calc(100% + 2px)', left: 0, width: '170px', backgroundColor: 'var(--paper-sheet)', border: '1px solid var(--ink-black)', borderTop: '3px solid var(--ink-black)', boxShadow: 'var(--shadow-dropdown)', maxHeight: '280px', overflowY: 'auto', zIndex: 100 }}>
                        {availableYearsAS.map(y => (
                          <div
                            key={y}
                            onClick={() => handleYearSelect(y)}
                            style={{
                              padding: '9px 12px',
                              cursor: 'pointer',
                              backgroundColor: y === selectedYearAS ? 'var(--ink-black)' : 'transparent',
                              color: y === selectedYearAS ? '#FFFFFF' : 'var(--ink-black)',
                              fontFamily: 'var(--font-mono)',
                              fontWeight: y === selectedYearAS ? 700 : 500,
                              fontSize: '12.5px',
                              borderBottom: '1px solid var(--rule-light)',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center'
                            }}
                          >
                            <span>{y}</span>
                            {y === 2024 && <span style={{ fontSize: '9.5px', textTransform: 'uppercase' }}>LATEST</span>}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* STATE SELECTOR */}
                  <div style={{ position: 'relative' }}>
                    <button
                      type="button"
                      onClick={() => { setStateDropdownOpen(!stateDropdownOpen); setYearDropdownOpen(false); }}
                      className="btn-secondary"
                      style={{ minWidth: '220px', justifyContent: 'space-between' }}
                    >
                      <span>STATE: <strong>{selectedState}</strong></span>
                      <ChevronDown size={14} />
                    </button>
                    {stateDropdownOpen && (
                      <div className="election-dropdown-menu election-dropdown-menu-right hide-scroll" style={{ position: 'absolute', top: 'calc(100% + 2px)', right: 0, minWidth: '270px', backgroundColor: 'var(--paper-sheet)', border: '1px solid var(--ink-black)', borderTop: '3px solid var(--ink-black)', boxShadow: 'var(--shadow-dropdown)', maxHeight: '320px', overflowY: 'auto', zIndex: 100 }}>
                        {availableStatesForYear.length > 0 && (
                          <div>
                            <div style={{ padding: '8px 12px', fontSize: '10px', fontFamily: 'var(--font-mono)', color: 'var(--ink-pewter)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', backgroundColor: 'var(--paper-tint)' }}>
                              POLLS IN {selectedYearAS} ({availableStatesForYear.length})
                            </div>
                            {availableStatesForYear.map(s => (
                              <div
                                key={`year-${s}`}
                                onClick={() => handleStateSelect(s)}
                                style={{
                                  padding: '8px 14px',
                                  cursor: 'pointer',
                                  backgroundColor: s === selectedState ? 'var(--ink-black)' : 'transparent',
                                  color: s === selectedState ? '#FFFFFF' : 'var(--ink-black)',
                                  fontFamily: 'var(--font-serif)',
                                  fontWeight: s === selectedState ? 700 : 500,
                                  fontSize: '13.5px',
                                  borderBottom: '1px solid var(--rule-light)',
                                  display: 'flex',
                                  justifyContent: 'space-between'
                                }}
                              >
                                <span>{s}</span>
                                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '10px' }}>CYCLE</span>
                              </div>
                            ))}
                          </div>
                        )}

                        <div style={{ padding: '8px 12px', fontSize: '10px', fontFamily: 'var(--font-mono)', color: 'var(--ink-pewter)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', backgroundColor: 'var(--paper-tint)', borderTop: '1px solid var(--rule-hairline)' }}>
                          ALL STATES &amp; UTs ({allStatesWithLatestYear.length})
                        </div>
                        {allStatesWithLatestYear.map(item => (
                          <div
                            key={`all-${item.name}`}
                            onClick={() => handleStateSelect(item.name)}
                            style={{
                              padding: '8px 14px',
                              cursor: 'pointer',
                              backgroundColor: item.name === selectedState ? 'var(--ink-black)' : 'transparent',
                              color: item.name === selectedState ? '#FFFFFF' : 'var(--ink-charcoal)',
                              fontFamily: 'var(--font-serif)',
                              fontWeight: item.name === selectedState ? 700 : 500,
                              fontSize: '13.5px',
                              borderBottom: '1px solid var(--rule-light)',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center'
                            }}
                          >
                            <span>{item.name}</span>
                            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '10.5px', opacity: 0.75 }}>{item.latestYear}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
              </div>
            </div>

            {currentData.length > 0 ? (() => {
              const activeYearObj = currentData.find(d => d.year === activeYear);
              const activeTotalSeats = activeYearObj?.total_seats || allPartiesForYear.reduce((s, p) => s + p.seats, 0);
              const activeMajMark = Math.floor(activeTotalSeats / 2) + 1;

              const matchesSeriesFilter = (partyCode) => {
                if (!isLS || visibleSeries.includes('Others')) return true;
                return LS_SERIES_DEFS.some(def => def.keys && visibleSeries.includes(def.id) && def.keys.includes(partyCode));
              };

              const filteredYearParties = allPartiesForYear.filter(p => matchesSeriesFilter(p.party));
              const hemiItems = allPartiesForYear.map(p => ({
                party: p.party,
                value: p.seats,
                display: `${p.seats} ${p.seats === 1 ? 'seat' : 'seats'}`,
                color: matchesSeriesFilter(p.party) ? getVibrantPartyColor(p.party) : '#E2E8F0'
              }));

              const barData = (filteredYearParties.length > 0 ? filteredYearParties : allPartiesForYear)
                .slice(0, 12)
                .map(p => ({ party: p.party, seats: p.seats, color: getVibrantPartyColor(p.party) }));

              const donutSource = (filteredYearParties.length > 0 ? filteredYearParties : allPartiesForYear);
              const donutTop6 = donutSource.slice(0, 6);
              const donutOthers = donutSource.slice(6).reduce((s, p) => s + p.seats, 0);
              const donutData = [
                ...donutTop6.map(p => ({ name: p.party, value: p.seats, color: getVibrantPartyColor(p.party) })),
                ...(donutOthers > 0 ? [{ name: 'Others', value: donutOthers, color: '#94A3B8' }] : [])
              ];

              const effectiveMode = isLS ? chartMode : 'trajectory';

              return (
                <>
                  {effectiveMode === 'trajectory' && (
                    <div style={{ width: '100%', height: '300px' }}>
                      <ResponsiveContainer width="100%" height={300}>
                        <LineChart
                          data={enrichedChartData}
                          margin={{ top: 18, right: 26, left: 10, bottom: 5 }}
                          onClick={(state) => {
                            if (state?.activeLabel) {
                              const yr = Number(state.activeLabel);
                              if (!Number.isNaN(yr)) {
                                setPinnedYear(prev => prev === yr ? null : yr);
                                if (isLS) setActiveYearLS(yr);
                              }
                            }
                          }}
                        >
                          <CartesianGrid strokeDasharray="2 3" stroke="#D4D4CE" vertical={false} />
                          <XAxis dataKey="year" stroke="#575753" tickLine={false} axisLine={{ stroke: '#0A0A0A' }} tick={{ fontFamily: 'IBM Plex Mono, monospace', fontSize: 11, fill: '#0A0A0A' }} />
                          <YAxis stroke="#575753" tickLine={false} axisLine={false} tick={{ fontFamily: 'IBM Plex Mono, monospace', fontSize: 11, fill: '#575753' }} />
                          {pinnedYear && (
                            <ReferenceLine x={pinnedYear} stroke="#111111" strokeDasharray="3 3" strokeWidth={1.2} />
                          )}
                          <Tooltip
                            cursor={{ stroke: '#111111', strokeDasharray: '3 3', strokeWidth: 1 }}
                            wrapperStyle={{ pointerEvents: 'none', zIndex: 30 }}
                            contentStyle={{ backgroundColor: '#FFFFFF', border: '1px solid #0A0A0A', borderRadius: '0px', color: '#0A0A0A', fontFamily: 'IBM Plex Mono, monospace', fontSize: '12px', boxShadow: '4px 4px 0 rgba(10,10,10,0.12)' }}
                            itemStyle={{ fontWeight: 700, color: '#0A0A0A' }}
                          />
                          {isLS ? (
                            LS_SERIES_DEFS.filter(def => visibleSeries.includes(def.id)).map(def => (
                              <Line
                                key={def.id}
                                type="monotone"
                                dataKey={def.id}
                                name={def.label}
                                stroke={def.color}
                                strokeWidth={def.width}
                                strokeDasharray={def.dash}
                                dot={{ r: 3, fill: def.color }}
                                activeDot={{ r: 5 }}
                              />
                            ))
                          ) : (
                            <>
                              <Line type="monotone" dataKey="BJP" name="BJP / BJS" stroke="#F97316" strokeWidth={2.6} dot={{ r: 3.5, fill: '#F97316' }} activeDot={{ r: 5 }} />
                              <Line type="monotone" dataKey="INC" name="INC" stroke="#0284C7" strokeWidth={2.2} strokeDasharray="7 3" dot={{ r: 3, fill: '#0284C7' }} activeDot={{ r: 5 }} />
                              <Line type="monotone" dataKey="party_wins.AITC" name="AITC / TMC" stroke="#10B981" strokeWidth={2} strokeDasharray="4 2" dot={{ r: 2.5 }} />
                              <Line type="monotone" dataKey="party_wins.SP" name="SP" stroke="#DC2626" strokeWidth={2} strokeDasharray="3 3" dot={{ r: 2.5 }} />
                              <Line type="monotone" dataKey="party_wins.AAP" name="AAP" stroke="#0D9488" strokeWidth={2} dot={{ r: 2.5 }} />
                              <Line type="monotone" dataKey="Others" name="Regional & Others" stroke="#64748B" strokeWidth={1.8} strokeDasharray="2 3" dot={false} />
                            </>
                          )}
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  )}

                  {effectiveMode === 'hemicycle' && (
                    <ChamberHemicycle
                      items={hemiItems}
                      total={activeTotalSeats}
                      centerValue={String(activeTotalSeats)}
                      centerLabel={`LOK SABHA ${activeYear}`}
                      majorityMark={activeMajMark}
                      exactDots
                      showAllParties
                    />
                  )}

                  {effectiveMode === 'bars' && (
                    <div style={{ width: '100%', height: '300px' }}>
                      <ResponsiveContainer width="100%" height={300}>
                        <BarChart data={barData} margin={{ top: 14, right: 20, left: 0, bottom: 10 }}>
                          <CartesianGrid strokeDasharray="2 3" stroke="#D4D4CE" vertical={false} />
                          <XAxis dataKey="party" stroke="#575753" tickLine={false} tick={{ fontFamily: 'IBM Plex Mono, monospace', fontSize: 10.5, fill: '#0A0A0A' }} />
                          <YAxis stroke="#575753" tickLine={false} axisLine={false} tick={{ fontFamily: 'IBM Plex Mono, monospace', fontSize: 11, fill: '#575753' }} />
                          <Tooltip
                            wrapperStyle={{ pointerEvents: 'none', zIndex: 30 }}
                            contentStyle={{ backgroundColor: '#FFFFFF', border: '1px solid #0A0A0A', borderRadius: '0px', fontFamily: 'IBM Plex Mono, monospace', fontSize: '12px' }}
                            formatter={(val) => [`${val} seats`, `Lok Sabha ${activeYear}`]}
                          />
                          <Bar dataKey="seats">
                            {barData.map((entry, idx) => (
                              <Cell key={`bar-${idx}`} fill={entry.color} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}

                  {effectiveMode === 'donut' && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: '28px', minHeight: '290px' }}>
                      <div style={{ width: '260px', height: '260px' }}>
                        <ResponsiveContainer width="100%" height={260}>
                          <PieChart>
                            <Pie
                              data={donutData}
                              dataKey="value"
                              nameKey="name"
                              innerRadius={68}
                              outerRadius={108}
                              paddingAngle={1.5}
                              stroke="#FFFFFF"
                              strokeWidth={1.5}
                            >
                              {donutData.map((entry, idx) => (
                                <Cell key={`pie-${idx}`} fill={entry.color} />
                              ))}
                            </Pie>
                            <Tooltip
                              wrapperStyle={{ pointerEvents: 'none', zIndex: 30 }}
                              contentStyle={{ backgroundColor: '#FFFFFF', border: '1px solid #0A0A0A', borderRadius: '0px', fontFamily: 'IBM Plex Mono, monospace', fontSize: '11.5px' }}
                              formatter={(val) => [`${val} seats (${((val / Math.max(1, activeTotalSeats)) * 100).toFixed(1)}%)`, 'Share']}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', minWidth: '210px', fontFamily: 'var(--font-mono)', fontSize: '11.5px' }}>
                        {donutData.map((d) => (
                          <div key={d.name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', borderBottom: '1px dashed #CBD5E1', paddingBottom: '4px' }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                              <i style={{ width: 9, height: 9, backgroundColor: d.color, display: 'inline-block' }} />
                              <strong>{d.name}</strong>
                            </span>
                            <span>{`${d.value} (${((d.value / Math.max(1, activeTotalSeats)) * 100).toFixed(1)}%)`}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {isLS && (
                    <div
                      className="hide-scroll"
                      style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '14px', paddingTop: '12px', borderTop: '1px solid var(--rule-light)', overflowX: 'auto', whiteSpace: 'nowrap' }}
                    >
                      <button
                        type="button"
                        onClick={() => setVisibleSeries(['BJP', 'INC', 'SP', 'TMC', 'DMK'])}
                        style={{ padding: '3px 8px', fontFamily: 'var(--font-mono)', fontSize: '9.5px', fontWeight: 700, border: '1px solid #111111', backgroundColor: 'var(--paper-tint)', color: '#111111', cursor: 'pointer', flexShrink: 0 }}
                      >
                        TOP 5
                      </button>
                      <button
                        type="button"
                        onClick={() => setVisibleSeries(LS_SERIES_DEFS.map(d => d.id))}
                        style={{ padding: '3px 8px', fontFamily: 'var(--font-mono)', fontSize: '9.5px', fontWeight: 700, border: '1px solid #111111', backgroundColor: 'var(--paper-tint)', color: '#111111', cursor: 'pointer', flexShrink: 0 }}
                      >
                        ALL MAJOR
                      </button>
                      <button
                        type="button"
                        onClick={() => { setVisibleSeries(['BJP', 'INC', 'Others']); setYearRange('1952-2024'); setPinnedYear(null); }}
                        style={{ padding: '3px 8px', fontFamily: 'var(--font-mono)', fontSize: '9.5px', fontWeight: 700, border: '1px solid #D4D4D4', backgroundColor: '#FFFFFF', color: '#525252', cursor: 'pointer', flexShrink: 0 }}
                      >
                        RESET
                      </button>
                      <span style={{ width: '1px', height: '16px', backgroundColor: '#E5E5E5', margin: '0 2px', flexShrink: 0 }} />
                      {LS_SERIES_DEFS.map((def) => {
                        const isOn = visibleSeries.includes(def.id);
                        return (
                          <button
                            key={def.id}
                            type="button"
                            onClick={() => toggleSeries(def.id)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                              padding: '3px 9px',
                              fontFamily: 'var(--font-mono)',
                              fontSize: '10px',
                              fontWeight: 700,
                              border: `1px solid ${isOn ? def.color : '#D4D4D4'}`,
                              backgroundColor: '#FFFFFF',
                              color: '#111111',
                              opacity: isOn ? 1 : 0.4,
                              cursor: 'pointer',
                              flexShrink: 0
                            }}
                          >
                            <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: def.color, display: 'inline-block' }} />
                            {def.label}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {isLS && effectiveMode === 'trajectory' && (
                    <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '6px', marginTop: '10px', flexWrap: 'wrap' }}>
                      {['1952-2024', '1989-2024', '2014-2024'].map((rng) => (
                        <button
                          key={rng}
                          type="button"
                          onClick={() => setYearRange(rng)}
                          style={{
                            padding: '2px 8px',
                            fontFamily: 'var(--font-mono)',
                            fontSize: '10px',
                            fontWeight: 700,
                            border: yearRange === rng ? '1px solid #111111' : '1px solid #E5E5E5',
                            backgroundColor: yearRange === rng ? '#111111' : '#FFFFFF',
                            color: yearRange === rng ? '#FFFFFF' : '#525252',
                            cursor: 'pointer'
                          }}
                        >
                          {rng.replace('-', '–')}
                        </button>
                      ))}
                    </div>
                  )}

                  {isLS && effectiveMode !== 'trajectory' && (
                    <div
                      className="hide-scroll"
                      tabIndex={0}
                      role="group"
                      aria-label="Election year timeline scrubber"
                      onKeyDown={(e) => {
                        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
                        e.preventDefault();
                        const idx = currentData.findIndex(item => item.year === activeYear);
                        if (idx === -1) return;
                        const nextIdx = e.key === 'ArrowRight'
                          ? Math.min(currentData.length - 1, idx + 1)
                          : Math.max(0, idx - 1);
                        setActiveYearLS(currentData[nextIdx].year);
                      }}
                      style={{ display: 'flex', alignItems: 'center', gap: '5px', marginTop: '10px', overflowX: 'auto', whiteSpace: 'nowrap', paddingBottom: '2px', outline: 'none' }}
                    >
                      {currentData.map((d) => {
                        const active = d.year === activeYear;
                        return (
                          <button
                            key={`scrub-${d.year}`}
                            type="button"
                            onClick={() => setActiveYearLS(d.year)}
                            style={{
                              padding: '3px 9px',
                              fontFamily: 'var(--font-mono)',
                              fontSize: '10.5px',
                              fontWeight: 700,
                              border: active ? '1px solid #111111' : '1px solid #E5E5E5',
                              backgroundColor: active ? '#111111' : '#FFFFFF',
                              color: active ? '#FFFFFF' : '#525252',
                              cursor: 'pointer',
                              flexShrink: 0
                            }}
                          >
                            {d.year}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              );
            })() : (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '260px', fontFamily: 'var(--font-editorial)', fontStyle: 'italic', color: 'var(--ink-pewter)' }}>
                No archival trajectory available for {isLS ? 'Lok Sabha' : selectedState}.
              </div>
            )}
          </div>
          )}

          {/* ARCHIVAL CHRONOLOGY SCRUBBER */}
          <div className="gazette-card" style={{ padding: '20px 24px', marginBottom: '28px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
              <div style={{ fontFamily: 'var(--font-serif)', fontSize: '18px', fontWeight: 800, color: 'var(--ink-black)' }}>
                Select Electoral Cycle — {isLS ? 'Lok Sabha' : selectedState}{' '}
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', color: 'var(--ink-pewter)', fontWeight: 500 }}>
                  ({currentData[0]?.year || 1952}–{currentData[currentData.length - 1]?.year || 2024})
                </span>
              </div>
              <button
                type="button"
                onClick={() => onSelectYear(activeYear, isLS, selectedState)}
                className="btn-primary"
              >
                <List size={14} /> INSPECT {activeYear} CONSTITUENCY ROLLS →
              </button>
            </div>

            <div ref={scrollRef} style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {currentData.map((data) => {
                const isActive = data.year === activeYear;
                return (
                  <button
                    key={data.year}
                    type="button"
                    onClick={() => setActiveYearFunc(data.year)}
                    className={`broadsheet-tab ${isActive ? 'active' : ''}`}
                    style={{ padding: '6px 12px', fontSize: '12px' }}
                  >
                    {data.year}
                  </button>
                );
              })}
            </div>
          </div>

          {/* CHAMBER HEMICYCLE SUMMARY CARD (Exact 1:1 Seat Dots + Full Party Ledger for LS) */}
          {allPartiesForYear.length > 0 && (() => {
            const activeYearObj = currentData.find(d => d.year === activeYear);
            const totalSeats = activeYearObj?.total_seats || allPartiesForYear.reduce((s, p) => s + p.seats, 0);
            const majMark = Math.floor(totalSeats / 2) + 1;
            const leaderParty = allPartiesForYear[0];
            const leaderColor = getVibrantPartyColor(leaderParty?.party);
            const listedSum = allPartiesForYear.reduce((s, p) => s + p.seats, 0);
            const arcItems = allPartiesForYear.map(p => ({
              party: p.party,
              value: p.seats,
              display: `${p.seats} ${p.seats === 1 ? 'seat' : 'seats'}`,
              color: getVibrantPartyColor(p.party)
            }));
            if (totalSeats > listedSum) {
              arcItems.push({ party: 'Others', value: totalSeats - listedSum, display: `${totalSeats - listedSum} seats`, color: '#94A3B8' });
            }
            return (
              <section
                className="gazette-card"
                style={{ padding: '20px 22px', marginBottom: '26px', borderTop: `4px solid ${leaderColor}`, backgroundColor: '#FFFFFF' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{ backgroundColor: '#0F766E', color: '#FFFFFF', fontFamily: 'var(--font-mono)', fontSize: '9.5px', fontWeight: 800, padding: '2px 7px', letterSpacing: '0.08em' }}>
                      ● FINAL TALLY
                    </span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: '10.5px', fontWeight: 800, color: leaderColor, letterSpacing: '0.08em' }}>
                      {isLS ? `LOK SABHA ${activeYear}` : `${selectedState.toUpperCase()} VIDHAN SABHA ${activeYear}`}
                    </span>
                  </div>
                  <span className="badge badge-official">
                    MAJORITY: {majMark}/{totalSeats}
                  </span>
                </div>
                <ChamberHemicycle
                  items={arcItems}
                  total={totalSeats}
                  centerValue={String(totalSeats)}
                  centerLabel={`${isLS ? 'LOK SABHA' : 'ASSEMBLY'} ${activeYear}`}
                  majorityMark={majMark}
                  exactDots={isLS}
                  showAllParties={isLS}
                  maxDots={122}
                />
              </section>
            );
          })()}

          {/* TOP 10 PARTY STANDINGS LEDGER */}
          <div className="broadsheet-section-header">
            <h2 className="broadsheet-section-title">
              Leading Parliamentary &amp; Assembly Parties — {activeYear} Cycle
            </h2>
            <button
              type="button"
              onClick={() => onSelectYear(activeYear, isLS, selectedState)}
              className="btn-ghost"
              style={{ fontSize: '11px' }}
            >
              Open All {activeYear} Seats →
            </button>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))',
              gap: '18px',
              marginBottom: '36px'
            }}
          >
            {topParties.map((data, index) => {
              const sharePct = data.total > 0 ? ((data.seats / data.total) * 100).toFixed(1) : '0.0';
              const pColor = getVibrantPartyColor(data.party);
              return (
                <div
                  key={data.party}
                  onClick={() => onSelectYear(activeYear, isLS, selectedState)}
                  className="gazette-card"
                  style={{
                    padding: '20px 22px',
                    borderTop: `3px solid ${pColor}`,
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '14px'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', fontWeight: 700, color: 'var(--ink-pewter)', letterSpacing: '0.08em' }}>
                      RANK NO. {String(index + 1).padStart(2, '0')}
                    </span>
                    <PartyBadge party={data.party} size={15} boxed compact />
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                    <PartyBadge party={data.party} size={50} showLabel={false} boxed />

                    <div style={{ flex: 1 }}>
                      <div style={{ fontFamily: 'var(--font-serif)', fontSize: '26px', fontWeight: 900, color: 'var(--ink-black)', lineHeight: 1.1 }}>
                        {data.seats}{' '}
                        <span style={{ fontFamily: 'var(--font-editorial)', fontStyle: 'italic', fontSize: '14px', fontWeight: 500, color: 'var(--ink-slate)' }}>
                          seats won
                        </span>
                      </div>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color: 'var(--ink-graphite)', marginTop: '3px' }}>
                        {sharePct}% OF {data.total} CHAMBER SEATS
                      </div>
                    </div>
                  </div>

                  <div style={{ width: '100%', height: '7px', backgroundColor: '#E2E8F0' }}>
                    <div
                      style={{
                        width: `${Math.min(100, Number(sharePct))}%`,
                        height: '100%',
                        backgroundColor: pColor
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* SITTING STATE ASSEMBLY MLAs MESH */}
          {isAS && sittingLeaders.length > 0 && (
            <div className="gazette-card" style={{ padding: '24px 26px', marginBottom: '36px', borderTop: '2px solid var(--ink-black)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px', flexWrap: 'wrap', gap: '12px', paddingBottom: '12px', borderBottom: '1px solid var(--rule-hairline)' }}>
                <div>
                  <div className="broadsheet-kicker" style={{ marginBottom: '4px' }}>
                    SITTING LEGISLATIVE ASSEMBLY REGISTER
                  </div>
                  <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '21px', fontWeight: 800, color: 'var(--ink-black)', margin: 0 }}>
                    Sitting MLAs of {selectedState} ({stateTotalLeaders || sittingLeaders.length})
                  </h3>
                </div>
                <a
                  href={`/directory?state=${encodeURIComponent(selectedState)}`}
                  onClick={(e) => {
                    if (window.history && window.history.pushState) {
                      e.preventDefault();
                      window.history.pushState({}, '', `/directory?state=${encodeURIComponent(selectedState)}`);
                      window.dispatchEvent(new PopStateEvent('popstate'));
                    }
                  }}
                  className="btn-secondary"
                  style={{ textDecoration: 'none', height: '32px', fontSize: '10.5px' }}
                >
                  ALL {selectedState.toUpperCase()} REPRESENTATIVES →
                </a>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 270px), 1fr))', gap: '14px' }}>
                {sittingLeaders.map(leader => {
                  const photo = leader.profilePhoto || leader.photoURL || 'https://www.opinar.in/og-image.jpg';
                  return (
                    <a
                      key={leader.id}
                      href={`/directory/${leader.id}`}
                      onClick={(e) => {
                        if (onSelectLeader) {
                          e.preventDefault();
                          onSelectLeader(leader.id);
                        }
                      }}
                      style={{
                        backgroundColor: 'var(--paper-canvas)',
                        border: '1px solid var(--rule-hairline)',
                        borderLeft: `4px solid ${getVibrantPartyColor(leader.party)}`,
                        padding: '12px 14px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        textDecoration: 'none',
                        color: 'var(--ink-black)',
                        transition: 'border-color 140ms ease, background-color 140ms ease'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.borderColor = 'var(--ink-black)';
                        e.currentTarget.style.backgroundColor = 'var(--paper-sheet)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.borderColor = 'var(--rule-hairline)';
                        e.currentTarget.style.backgroundColor = 'var(--paper-canvas)';
                      }}
                    >
                      <img
                        src={photo}
                        alt={leader.name}
                        style={{
                          width: '46px',
                          height: '46px',
                          objectFit: 'cover',
                          border: '1px solid var(--ink-black)',
                          backgroundColor: 'var(--paper-tint)',
                          flexShrink: 0
                        }}
                        onError={(e) => { e.currentTarget.src = 'https://www.opinar.in/og-image.jpg'; }}
                      />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontFamily: 'var(--font-serif)', fontSize: '15px', fontWeight: 800, color: 'var(--ink-black)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {leader.name}
                        </div>
                        <div style={{ fontFamily: 'var(--font-editorial)', fontSize: '12.5px', color: 'var(--ink-slate)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {leader.constituency || 'Constituency'}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
                          <PartyBadge party={leader.party || 'IND'} size={14} compact />
                          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '10px', color: 'var(--ink-pewter)' }}>
                            · {leader.type === 'MP_LS' ? 'MP' : 'MLA'}
                          </span>
                        </div>
                      </div>
                    </a>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
