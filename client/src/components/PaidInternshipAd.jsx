import React, { useState } from 'react';
import { useLanguage } from '../context/LanguageContext';

/**
 * Self-hosted house promo banner for PaidInternship.in.
 * Automatically switches between English and Hindi via LanguageContext.
 * Zero extra API/CDN calls, zero Firebase reads.
 */
export default function PaidInternshipAd({ variant = 'referral' }) {
  const { isHindi } = useLanguage();
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) return null;

  if (variant === 'certificate') {
    const href = isHindi
      ? 'https://paidinternship.in/?utm_source=opinar&utm_medium=display&utm_campaign=certificate_hook_hi'
      : 'https://paidinternship.in/?utm_source=opinar&utm_medium=display&utm_campaign=certificate_hook_en';

    const handleInfo = (e) => {
      e.preventDefault();
      e.stopPropagation();
      window.alert(
        isHindi
          ? 'PaidInternship.in द्वारा प्रायोजित — वेरिफाइड IT इंटर्नशिप सर्टिफिकेट, कोर्स और मॉक इंटरव्यू।'
          : 'Sponsored by PaidInternship.in — Verified IT Internship Certificates, Courses & Mock Interviews.'
      );
    };

    const handleClose = (e) => {
      e.preventDefault();
      e.stopPropagation();
      setDismissed(true);
    };

    return (
      <div className={`pi-cert-wrap ${isHindi ? 'pi-hi' : ''}`}>
        <div className="pi-slot-label">{isHindi ? 'विज्ञापन · Advertisement' : 'Advertisement'}</div>
        <a
          className="pi-cert-card"
          href={href}
          target="_blank"
          rel="noopener sponsored"
          aria-label={
            isHindi
              ? 'PaidInternship.in — वेरिफाइड IT इंटर्नशिप सर्टिफिकेट और मॉक इंटरव्यू'
              : 'PaidInternship.in — Verified IT Internship Certificate, Projects and Mock Interviews'
          }
        >
          <div className="pi-controls">
            <button type="button" className="pi-ctrl-btn is-light" onClick={handleInfo} title={isHindi ? 'PaidInternship.in द्वारा प्रायोजित' : 'Sponsored placement by paidinternship.in'} aria-label={isHindi ? 'विज्ञापन जानकारी' : 'Ad info'}>i</button>
            <button type="button" className="pi-ctrl-btn is-light" onClick={handleClose} title={isHindi ? 'विज्ञापन बंद करें' : 'Close ad'} aria-label={isHindi ? 'विज्ञापन बंद करें' : 'Close ad'}>&times;</button>
          </div>

          <div className="pi-cert-mockup" aria-hidden="true">
            <div className="pi-cert-mockup-top">
              <span className="pi-cert-tag">{isHindi ? 'वेरिफाइड' : 'Verified'}</span>
              <span className="pi-cert-seal">&#10003;</span>
            </div>
            <div className="pi-cert-title-mini">{isHindi ? 'IT इंटर्नशिप सर्टिफिकेट' : 'IT Internship Certificate'}</div>
            <div className="pi-cert-lines">
              <div className="pi-cert-line" />
              <div className="pi-cert-line short" />
            </div>
            <div className="pi-cert-mockup-foot">
              <span>ID: PI-2027</span>
              <span>{isHindi ? 'रिज्यूमे रेडी' : 'Resume Ready'}</span>
            </div>
          </div>

          <div className="pi-content">
            <div className="pi-meta">
              <span className="pi-cert-ad-badge">{isHindi ? 'विज्ञापन' : 'Ad'}</span>
              <span className="pi-cert-domain">paidinternship.in</span>
              <span className="pi-cert-urgency-pill">
                &#9733; {isHindi ? 'कॉलेज क्रेडिट व प्लेसमेंट के लिए' : 'College Credit & Placement Ready'}
              </span>
            </div>

            <h3 className="pi-cert-headline">
              {isHindi ? 'क्या आपको वेरिफाइड IT इंटर्नशिप सर्टिफिकेट चाहिए?' : 'Need a Verified IT Internship Certificate?'}
            </h3>
            <p className="pi-cert-desc">
              {isHindi
                ? 'असली IT प्रोजेक्ट्स और 1-on-1 मॉक इंटरव्यू के साथ सीखें, वेरिफाइड सर्टिफिकेट पाएं और कैंपस प्लेसमेंट व जॉब के लिए रेफरल सपोर्ट हासिल करें।'
                : 'Build real IT projects, prepare with 1-on-1 mock interviews, and earn a verifiable certificate—plus referral support for campus & fresher roles.'}
            </p>

            <div className="pi-cert-trust-list">
              <span className="pi-trust-item"><span className="pi-cert-check">&#10003;</span> {isHindi ? 'वेरिफाइड सर्टिफिकेट ID' : 'Verifiable Certificate ID'}</span>
              <span className="pi-trust-item"><span className="pi-cert-check">&#10003;</span> {isHindi ? '1-on-1 मॉक इंटरव्यू' : '1-on-1 Mock Interviews'}</span>
              <span className="pi-trust-item"><span className="pi-cert-check">&#10003;</span> {isHindi ? 'जॉब रेफरल सपोर्ट' : 'Hiring Referrals'}</span>
            </div>
          </div>

          <div className="pi-cta-col">
            <span className="pi-cert-cta-btn">
              {isHindi ? 'कोर्स और ट्रैक देखें' : 'View Tracks'} <span className="pi-cta-arrow">&rarr;</span>
            </span>
            <span className="pi-cert-cta-sub">{isHindi ? 'फाइनल-ईयर छात्रों व फ्रेशर्स के लिए' : 'Final-Year Students & Freshers'}</span>
          </div>
        </a>
      </div>
    );
  }

  // Default: Dark Fintech Referral Ad
  const href = isHindi
    ? 'https://paidinternship.in/?utm_source=opinar&utm_medium=display&utm_campaign=earn_15k_referral_hi'
    : 'https://paidinternship.in/?utm_source=opinar&utm_medium=display&utm_campaign=earn_15k_referral_en';

  const handleInfo = (e) => {
    e.preventDefault();
    e.stopPropagation();
    window.alert(
      isHindi
        ? 'PaidInternship.in रेफरल पार्टनर प्रोग्राम — प्रति रेफरल ₹500 तक कमाएं।'
        : 'Sponsored by PaidInternship.in — Campus & Referral Partner Program (Up to ₹500/referral/day).'
    );
  };

  const handleClose = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDismissed(true);
  };

  return (
    <div className={`pi-ref-wrap ${isHindi ? 'pi-hi' : ''}`}>
      <div className="pi-slot-label">{isHindi ? 'विज्ञापन · Advertisement' : 'Advertisement'}</div>
      <a
        className="pi-ref-card"
        href={href}
        target="_blank"
        rel="noopener sponsored"
        aria-label={
          isHindi
            ? 'PaidInternship.in के साथ ₹15,000 प्रति माह तक कमाएं — प्रति रेफरल ₹500 तक'
            : 'Earn up to ₹15,000 per month with PaidInternship.in — Up to ₹500 per referral per day'
        }
      >
        <div className="pi-controls">
          <button type="button" className="pi-ctrl-btn is-light" onClick={handleInfo} title={isHindi ? 'PaidInternship.in द्वारा प्रायोजित' : 'Sponsored by paidinternship.in'} aria-label={isHindi ? 'विज्ञापन जानकारी' : 'Ad info'}>i</button>
          <button type="button" className="pi-ctrl-btn is-light" onClick={handleClose} title={isHindi ? 'विज्ञापन बंद करें' : 'Close ad'} aria-label={isHindi ? 'विज्ञापन बंद करें' : 'Close ad'}>&times;</button>
        </div>

        <div className="pi-payout-box" aria-hidden="true">
          <div>
            <div className="pi-payout-top">
              <span className="pi-payout-tag">{isHindi ? 'पार्टनर कमाई' : 'Partner Earnings'}</span>
              <span className="pi-payout-rate">{isHindi ? 'डेली पेआउट' : 'Daily'}</span>
            </div>
            <div className="pi-big-num">
              &#8377;15,000<span style={{ fontSize: '13px', fontWeight: 600 }}>{isHindi ? '/माह' : '/mo'}</span>
            </div>
            <div className="pi-big-sub">
              {isHindi ? '₹500 तक प्रति रेफरल / दिन' : 'Up to ₹500 per referral / day'}
            </div>
          </div>
          <div className="pi-math-pill">
            <span>{isHindi ? '1 रेफरल / दिन' : '1 Referral / Day'}</span>
            <span>= &#8377;500 &times; 30</span>
          </div>
        </div>

        <div className="pi-content">
          <div className="pi-meta">
            <span className="pi-ref-ad-badge">{isHindi ? 'विज्ञापन' : 'Ad'}</span>
            <span className="pi-ref-domain">paidinternship.in</span>
            <span className="pi-live-pill">
              <span className="pi-live-dot" />
              {isHindi ? '₹500 तक / रेफरल' : 'Up to ₹500 / Referral'}
            </span>
          </div>

          <h3 className="pi-ref-headline">
            {isHindi ? (
              <>दोस्तों को रेफर करें और <span>&#8377;15,000/महीना</span> तक कमाएं</>
            ) : (
              <>Earn Up to <span>&#8377;15,000/Month</span> by Referring Friends</>
            )}
          </h3>
          <p className="pi-ref-desc">
            {isHindi
              ? 'कॉलेज के दोस्तों के साथ वेरिफाइड IT इंटर्नशिप, मॉक इंटरव्यू व सर्टिफिकेट शेयर करें और रोज़ाना ₹500 तक प्रति रेफरल कमाएं — बिना किसी निवेश के।'
              : 'Share verified IT internships, mock interviews & certificates with college friends and earn up to ₹500 per referral every day—zero investment required.'}
          </p>

          <div className="pi-ref-trust-list">
            <span className="pi-trust-item"><span className="pi-ref-check">&#10003;</span> {isHindi ? '₹500 तक रोज़ाना' : 'Up to ₹500 / Day'}</span>
            <span className="pi-trust-item"><span className="pi-ref-check">&#10003;</span> {isHindi ? 'कोई जॉइनिंग फीस नहीं' : 'Zero Joining Fee'}</span>
            <span className="pi-trust-item"><span className="pi-ref-check">&#10003;</span> {isHindi ? 'कॉलेज छात्रों के लिए बेस्ट' : 'Ideal for College Students'}</span>
          </div>
        </div>

        <div className="pi-cta-col">
          <span className="pi-ref-cta-btn">
            {isHindi ? 'कमाई शुरू करें' : 'Start Earning'} <span className="pi-cta-arrow">&rarr;</span>
          </span>
          <span className="pi-ref-cta-sub">{isHindi ? '1 मिनट में अपना रेफरल लिंक पाएं' : 'Get Your Referral Link in 1 Min'}</span>
        </div>
      </a>
    </div>
  );
}
