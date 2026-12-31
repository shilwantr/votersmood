import React from 'react';
import { useLanguage } from '../context/LanguageContext';

export default function Footer({ onNavigatePath }) {
  const { t } = useLanguage();
  const year = new Date().getFullYear();

  const handleInternalLink = (e, path) => {
    e.preventDefault();
    if (onNavigatePath) {
      onNavigatePath(path);
    } else {
      window.history.pushState({}, '', path);
      window.dispatchEvent(new Event('popstate'));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <footer
      style={{
        backgroundColor: 'var(--paper-sheet)',
        borderTop: '2px solid var(--ink-black)',
        marginTop: '48px',
        color: 'var(--ink-black)'
      }}
    >
      <div className="container" style={{ padding: '22px 28px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {/* Row 1: Brand + Mandatory Privacy Policy + Copyright */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '10px',
            paddingBottom: '10px',
            borderBottom: '1px solid var(--rule-hairline)'
          }}
        >
          <span style={{ fontFamily: 'var(--font-serif)', fontSize: '18px', fontWeight: 900, letterSpacing: '-0.02em' }}>
            {t('footerBrand')}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '14px', fontFamily: 'var(--font-mono)', fontSize: '10.5px', color: 'var(--ink-slate)' }}>
            <a
              href="/privacy-policy"
              onClick={(e) => handleInternalLink(e, '/privacy-policy')}
              style={{ color: 'var(--ink-black)', textDecoration: 'underline', fontWeight: 600 }}
            >
              {t('privacyTerms')}
            </a>
            <span>© {year} OPINAR GAZETTE · INDEPENDENT CIVIC ARCHIVE</span>
          </div>
        </div>

        {/* Row 2: Mandatory Non-Affiliation Disclaimer */}
        <div style={{ fontFamily: 'var(--font-mono)', fontSize: '10.5px', color: 'var(--ink-charcoal)', lineHeight: 1.55 }}>
          <strong>{t('disclaimerLabel')}</strong> {t('disclaimerText')}
        </div>

        {/* Row 3: Official Public Sources */}
        <div style={{ fontFamily: 'var(--font-mono)', fontSize: '10.5px', color: 'var(--ink-slate)', lineHeight: 1.55 }}>
          <strong>{t('officialSources')}</strong>{' '}
          <a href="https://www.eci.gov.in/" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--ink-black)', textDecoration: 'underline' }}>eci.gov.in</a>
          {' · '}
          <a href="https://results.eci.gov.in/" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--ink-black)', textDecoration: 'underline' }}>results.eci.gov.in</a>
          {' · '}
          <a href="https://sansad.in/" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--ink-black)', textDecoration: 'underline' }}>sansad.in</a>
          {' · '}
          <a href="https://lgdirectory.gov.in/" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--ink-black)', textDecoration: 'underline' }}>lgdirectory.gov.in</a>
          {' · '}
          <a href="https://www.mohua.gov.in/" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--ink-black)', textDecoration: 'underline' }}>mohua.gov.in</a>
          {' · '}
          <a href="https://www.india.gov.in/" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--ink-black)', textDecoration: 'underline' }}>india.gov.in</a>
        </div>
      </div>
    </footer>
  );
}
