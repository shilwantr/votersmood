import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'opinar_lang';

export const STATE_NAMES_HI = {
  'Uttar Pradesh': 'उत्तर प्रदेश',
  'Punjab': 'पंजाब',
  'Uttarakhand': 'उत्तराखंड',
  'Manipur': 'मणिपुर',
  'Goa': 'गोवा',
  'Maharashtra': 'महाराष्ट्र',
  'Bihar': 'बिहार',
  'Delhi': 'दिल्ली',
  'Gujarat': 'गुजरात',
  'Rajasthan': 'राजस्थान',
  'Madhya Pradesh': 'मध्य प्रदेश',
  'Karnataka': 'कर्नाटक',
  'Tamil Nadu': 'तमिलनाडु',
  'West Bengal': 'पश्चिम बंगाल',
  'Kerala': 'केरल',
  'Telangana': 'तेलंगाना',
  'Andhra Pradesh': 'आंध्र प्रदेश',
  'Haryana': 'हरियाणा',
  'Odisha': 'ओडिशा',
  'Jharkhand': 'झारखंड',
  'Assam': 'असम',
  'Chhattisgarh': 'छत्तीसगढ़',
  'Himachal Pradesh': 'हिमाचल प्रदेश'
};

const DICT = {
  en: {
    // Navbar
    brand: 'The Opinar',
    navFront: 'Front Page',
    navElections: 'Elections',
    navParliament: 'Parliament',
    navPolls: 'Polls',
    navLive2027: 'Live 2027',
    navRegister: 'Register',
    navRegisterVoter: 'Register Voter',
    mobFront: 'Front',
    mobElections: 'Elections',
    mobBills: 'Bills',
    mobPolls: 'Polls',
    subLokSabha: 'Lok Sabha',
    subAssembly: 'State Assembly',
    subAtlas: 'India Atlas',
    subMunicipal: 'Municipal',
    subPanchayat: 'Panchayati Raj',
    subByElections: 'By-Elections',
    subBills: 'Bills & Referendum',
    subSpeeches: 'Floor Speeches',
    subMlc: 'Vidhan Parishad (MLCs)',
    subPublicBallots: 'Public Ballots',
    subStandings: 'Standings',
    // Carousel & Meters
    ec27Kicker: '2027 Assembly Watch · Interactive Poll',
    legislativeAssembly: 'Legislative Assembly',
    seats: 'Seats',
    window: 'Window',
    termEnds: 'Term Ends',
    incumbentGovt: 'Incumbent Govt',
    ballotRecorded: 'Your ballot for this state has been recorded.',
    oneVoteNote: 'One vote permitted per user per state.',
    vote: 'Vote',
    voteRecorded: '✓ Vote Recorded',
    locked: 'Locked',
    photoSoon: 'Photo Soon',
    pulse: 'Pulse',
    voteToSeePulse: 'Vote to see pulse',
    voteToUnlock: 'Vote to unlock',
    voted: 'voted',
    voteWord: 'VOTE',
    votesWord: 'VOTES',
    // Home Page
    publicSentimentHeading: 'Public Sentiment & Standings',
    allBallots: 'All Ballots →',
    publicBallotBox: 'Public Ballot Box',
    surveysOpen: 'Citizen Sentiment Surveys Open',
    surveysDesc: 'Cast your anonymous ballot on national and state electoral moods or evaluate sitting representatives.',
    openPublicBallots: 'Open Public Ballots',
    repStandings: 'Representative Standings',
    fullLedger: 'Full Ledger →',
    compilingReturns: 'Compiling representative approval returns…',
    rateArrow: 'Rate →',
    // Live 2027 Hub
    dueIn2027: 'Due in 2027',
    statesLabel: 'States',
    seatsWithDeclared: 'Seats With Declared Candidates',
    colState: 'State',
    colNextElection: 'Next Election',
    colIncumbent: 'Incumbent',
    colTotalSeats: 'Total Seats',
    colDeclared: 'Declared',
    colConstituency: 'Constituency',
    colDistrict: 'District',
    colDeclaredParties: 'Declared Parties',
    colPrevTotal: '2022 Total',
    all: 'ALL',
    declared: 'DECLARED',
    tbd: 'TBD',
    searchSeatPlaceholder: 'Search seat or candidate...',
    districts: 'Districts',
    allDistricts: 'All Districts',
    filterDistrict: 'Filter district...',
    // Footer
    footerBrand: 'THE OPINAR GAZETTE',
    privacyTerms: 'Privacy Policy & Terms',
    disclaimerLabel: 'DISCLAIMER:',
    disclaimerText: 'Opinar is an independent civic information platform and does not represent any government entity, nor is it affiliated with the Election Commission of India or Parliament of India.',
    officialSources: 'OFFICIAL PUBLIC SOURCES:',
    advertisement: 'Advertisement'
  },
  hi: {
    // Navbar
    brand: 'द ओपिनार',
    navFront: 'मुख्य पृष्ठ',
    navElections: 'चुनाव',
    navParliament: 'संसद',
    navPolls: 'जनमत',
    navLive2027: 'लाइव 2027',
    navRegister: 'पंजीकरण',
    navRegisterVoter: 'मतदाता पंजीकरण',
    mobFront: 'मुख्य',
    mobElections: 'चुनाव',
    mobBills: 'विधेयक',
    mobPolls: 'जनमत',
    subLokSabha: 'लोकसभा',
    subAssembly: 'विधानसभा',
    subAtlas: 'भारत मानचित्र',
    subMunicipal: 'नगर निकाय',
    subPanchayat: 'पंचायती राज',
    subByElections: 'उपचुनाव',
    subBills: 'विधेयक एवं जनमत',
    subSpeeches: 'सदन भाषण',
    subMlc: 'विधान परिषद (MLC)',
    subPublicBallots: 'सार्वजनिक मतदान',
    subStandings: 'रैंकिंग',
    // Carousel & Meters
    ec27Kicker: '2027 विधानसभा चुनाव · लाइव जनमत',
    legislativeAssembly: 'विधानसभा',
    seats: 'सीटें',
    window: 'संभावित समय',
    termEnds: 'कार्यकाल समाप्ति',
    incumbentGovt: 'वर्तमान सरकार',
    ballotRecorded: 'इस राज्य के लिए आपका मत दर्ज कर लिया गया है।',
    oneVoteNote: 'प्रत्येक राज्य के लिए एक उपयोगकर्ता का एक ही मत मान्य है।',
    vote: 'वोट दें',
    voteRecorded: '✓ वोट दर्ज',
    locked: 'लॉक',
    photoSoon: 'फ़ोटो जल्द',
    pulse: 'पल्स',
    voteToSeePulse: 'नतीजे देखने के लिए वोट करें',
    voteToUnlock: 'देखने के लिए वोट करें',
    voted: 'वोट',
    voteWord: 'वोट',
    votesWord: 'वोट',
    // Home Page
    publicSentimentHeading: 'जनमत एवं रैंकिंग',
    allBallots: 'सभी मतदान →',
    publicBallotBox: 'सार्वजनिक मतपेटी',
    surveysOpen: 'नागरिक जनमत सर्वेक्षण जारी',
    surveysDesc: 'राष्ट्रीय और राज्य चुनाव के माहौल पर अपना गुप्त मत दें या अपने जनप्रतिनिधियों का मूल्यांकन करें।',
    openPublicBallots: 'मतदान खोलें',
    repStandings: 'जनप्रतिनिधि रैंकिंग',
    fullLedger: 'पूरी सूची →',
    compilingReturns: 'जनप्रतिनिधि रैंकिंग लोड हो रही है…',
    rateArrow: 'रेटिंग →',
    // Live 2027 Hub
    dueIn2027: '2027 में होने वाले चुनाव',
    statesLabel: 'राज्य',
    seatsWithDeclared: 'सीटों पर उम्मीदवार घोषित',
    colState: 'राज्य',
    colNextElection: 'अगला चुनाव',
    colIncumbent: 'सत्तारूढ़ दल',
    colTotalSeats: 'कुल सीटें',
    colDeclared: 'घोषित',
    colConstituency: 'विधानसभा क्षेत्र',
    colDistrict: 'ज़िला',
    colDeclaredParties: 'घोषित दल',
    colPrevTotal: '2022 कुल',
    all: 'सभी',
    declared: 'घोषित',
    tbd: 'लंबित',
    searchSeatPlaceholder: 'सीट या उम्मीदवार खोजें...',
    districts: 'ज़िले',
    allDistricts: 'सभी ज़िले',
    filterDistrict: 'ज़िला खोजें...',
    // Footer
    footerBrand: 'द ओपिनार गज़ट',
    privacyTerms: 'गोपनीयता नीति एवं शर्तें',
    disclaimerLabel: 'अस्वीकरण:',
    disclaimerText: 'ओपिनार एक स्वतंत्र नागरिक सूचना मंच है और किसी भी सरकारी संस्था का प्रतिनिधित्व नहीं करता है, न ही यह भारत निर्वाचन आयोग या संसद से संबद्ध है।',
    officialSources: 'आधिकारिक सार्वजनिक स्रोत:',
    advertisement: 'विज्ञापन'
  }
};

const LanguageContext = createContext({
  lang: 'en',
  isHindi: false,
  setLang: () => {},
  toggleLang: () => {},
  t: (key) => DICT.en[key] || key,
  stateName: (name) => name
});

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === 'hi' ? 'hi' : 'en';
    } catch {
      return 'en';
    }
  });

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const setLang = useCallback((next) => {
    const valid = next === 'hi' ? 'hi' : 'en';
    setLangState(valid);
    try {
      localStorage.setItem(STORAGE_KEY, valid);
    } catch {}
  }, []);

  const toggleLang = useCallback(() => {
    setLang(lang === 'en' ? 'hi' : 'en');
  }, [lang, setLang]);

  const t = useCallback((key) => {
    return (DICT[lang] && DICT[lang][key]) || DICT.en[key] || key;
  }, [lang]);

  const stateName = useCallback((name) => {
    if (lang !== 'hi') return name;
    return STATE_NAMES_HI[name] || name;
  }, [lang]);

  return (
    <LanguageContext.Provider value={{ lang, isHindi: lang === 'hi', setLang, toggleLang, t, stateName }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
