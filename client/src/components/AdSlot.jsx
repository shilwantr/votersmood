import React, { useEffect, useRef } from 'react';
import { useLanguage } from '../context/LanguageContext';

/**
 * Reusable Google AdSense responsive display slot (SPA-safe).
 * Reserves vertical space to prevent CLS (Cumulative Layout Shift).
 * Usage after AdSense approval: <AdSlot slot="1234567890" />
 */
export default function AdSlot({ slot, format = 'auto', layout = null, fullWidthResponsive = true, minHeight = 90, style = {} }) {
  const { t } = useLanguage();
  const pushedRef = useRef(false);

  useEffect(() => {
    if (!slot || pushedRef.current) return;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
      pushedRef.current = true;
    } catch {}
  }, [slot]);

  if (!slot) return null;

  const isInArticle = layout === 'in-article';

  return (
    <div
      style={{
        display: 'block',
        position: 'relative',
        clear: 'both',
        width: '100%',
        minHeight: `${minHeight}px`,
        margin: '24px 0',
        paddingBottom: '4px',
        textAlign: 'center',
        overflow: 'hidden',
        isolation: 'isolate',
        ...style
      }}
    >
      <div style={{ fontFamily: 'var(--font-mono)', fontSize: '9px', color: '#94A3B8', letterSpacing: '0.08em', marginBottom: '4px', textTransform: 'uppercase' }}>
        {t('advertisement')}
      </div>
      <ins
        className="adsbygoogle"
        style={isInArticle ? { display: 'block', textAlign: 'center', maxWidth: '100%' } : { display: 'block', maxWidth: '100%' }}
        data-ad-client="ca-pub-8545747458508595"
        data-ad-slot={slot}
        data-ad-format={format}
        {...(layout ? { 'data-ad-layout': layout } : {})}
        {...(!isInArticle ? { 'data-full-width-responsive': fullWidthResponsive ? 'true' : 'false' } : {})}
      />
    </div>
  );
}
