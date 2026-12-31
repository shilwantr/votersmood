import React from 'react';
import { useLanguage } from '../context/LanguageContext';

export default function RedSentimentMeter({
  value = 0,
  leftLabel = 'Incumbent',
  rightLabel = 'Opposition',
  onVoteLeft = null,
  onVoteRight = null,
  selectedSide = null,
  showPercentages = false,
  leftPct = null,
  rightPct = null,
  totalVotes = null
}) {
  const { t } = useLanguage();
  const numericValue = Number.isFinite(Number(value)) ? Number(value) : 0;
  const clamped = Math.max(-100, Math.min(100, numericValue));
  const isUnlocked = Boolean(showPercentages);
  // Before voting, keep the meter needle locked straight at neutral (0°) so results stay hidden
  const angle = isUnlocked ? (clamped / 100) * 85 : 0;
  const safeTotal = typeof totalVotes === 'number' && totalVotes > 0 ? totalVotes : 0;

  const statusText = !isUnlocked
    ? 'Locked — vote to unlock pulse'
    : clamped < -5
    ? `Leans ${leftLabel}`
    : clamped > 5
    ? `Leans ${rightLabel}`
    : 'Neutral';

  return (
    <div
      className="red-meter"
      role="img"
      aria-label={`Sentiment pulse meter: ${statusText}`}
    >
      <svg
        viewBox="0 0 200 128"
        className="red-meter-svg"
        aria-hidden="true"
      >
        {/* Clean Light Grey Background Track Arc */}
        <path
          d="M 20 100 A 80 80 0 0 1 180 100"
          fill="none"
          stroke={isUnlocked ? '#E5E5E5' : '#EFECE6'}
          strokeWidth="12"
          strokeLinecap="round"
        />

        {/* Calibration Ticks */}
        <line x1="20" y1="100" x2="32" y2="100" stroke="#A3A3A3" strokeWidth="1.5" opacity={isUnlocked ? 1 : 0.45} />
        <line x1="43.4" y1="43.4" x2="51.9" y2="51.9" stroke="#A3A3A3" strokeWidth="1.5" opacity={isUnlocked ? 1 : 0.45} />
        <line x1="100" y1="12" x2="100" y2="27" stroke="#111111" strokeWidth="2" opacity={isUnlocked ? 1 : 0.4} />
        <line x1="156.6" y1="43.4" x2="148.1" y2="51.9" stroke="#A3A3A3" strokeWidth="1.5" opacity={isUnlocked ? 1 : 0.45} />
        <line x1="180" y1="100" x2="168" y2="100" stroke="#A3A3A3" strokeWidth="1.5" opacity={isUnlocked ? 1 : 0.45} />

        {/* Subtle Scale Reference Marks around the arc */}
        <text x="100" y="7" textAnchor="middle" fontFamily="var(--font-mono)" fontSize="7" fontWeight="600" fill="#737373" opacity={isUnlocked ? 1 : 0.45}>50%</text>
        <text x="34" y="36" textAnchor="middle" fontFamily="var(--font-mono)" fontSize="6.5" fontWeight="600" fill="#9CA3AF" opacity={isUnlocked ? 1 : 0.45}>75%</text>
        <text x="166" y="36" textAnchor="middle" fontFamily="var(--font-mono)" fontSize="6.5" fontWeight="600" fill="#9CA3AF" opacity={isUnlocked ? 1 : 0.45}>75%</text>
        <text x="8" y="98" textAnchor="middle" fontFamily="var(--font-mono)" fontSize="6" fontWeight="600" fill="#9CA3AF" opacity={isUnlocked ? 1 : 0.45}>100</text>
        <text x="192" y="98" textAnchor="middle" fontFamily="var(--font-mono)" fontSize="6" fontWeight="600" fill="#9CA3AF" opacity={isUnlocked ? 1 : 0.45}>100</text>

        {/* Animated Needle (muted/locked pre-vote, crimson post-vote) */}
        <g
          className="red-meter-needle"
          style={{
            transform: `rotate(${angle}deg)`,
            transformOrigin: '100px 100px',
            opacity: isUnlocked ? 1 : 0.35
          }}
        >
          <polygon points="96,100 104,100 100,23" fill={isUnlocked ? '#DC2626' : '#737373'} />
          <circle cx="100" cy="100" r="8.5" fill={isUnlocked ? '#111111' : '#737373'} />
          <circle cx="100" cy="100" r="3.5" fill={isUnlocked ? '#DC2626' : '#E5E5E5'} />
        </g>

        {/* Pre-vote lock prompt OR Post-vote percentage split */}
        {isUnlocked && typeof leftPct === 'number' && typeof rightPct === 'number' ? (
          <>
            <text
              x="26"
              y="119"
              textAnchor="middle"
              fontFamily="var(--font-mono)"
              fontSize="11"
              fontWeight="800"
              fill={selectedSide === 'left' ? '#DC2626' : '#525252'}
            >
              {`${leftPct}%`}
            </text>
            <text
              x="174"
              y="119"
              textAnchor="middle"
              fontFamily="var(--font-mono)"
              fontSize="11"
              fontWeight="800"
              fill={selectedSide === 'right' ? '#DC2626' : '#525252'}
            >
              {`${rightPct}%`}
            </text>
          </>
        ) : (
          <text
            x="100"
            y="120"
            textAnchor="middle"
            fontFamily="var(--font-mono)"
            fontSize="8"
            fontWeight="700"
            fill="#737373"
            letterSpacing="0.3"
          >
            {safeTotal > 0
              ? `${t('voteToUnlock')} · ${safeTotal.toLocaleString()} ${t('voted')}`
              : t('voteToSeePulse')}
          </text>
        )}
      </svg>

      {/* Big total vote readout centered under the meter borders after voting */}
      {isUnlocked && safeTotal > 0 && (
        <div className="red-meter-total" aria-live="polite">
          <span className="red-meter-total-num">{safeTotal.toLocaleString()}</span>
          <span className="red-meter-total-label">{safeTotal === 1 ? t('voteWord') : t('votesWord')}</span>
        </div>
      )}

      {/* Meter Axis Labels */}
      <div className="red-meter-labels">
        {onVoteLeft ? (
          <button
            type="button"
            onClick={onVoteLeft}
            className={clamped < -5 || selectedSide === 'left' ? 'is-leaning' : ''}
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              cursor: selectedSide ? 'default' : 'pointer',
              font: 'inherit',
              letterSpacing: 'inherit',
              textTransform: 'inherit',
              color: selectedSide === 'left' ? '#DC2626' : 'inherit'
            }}
          >
            {leftLabel}
          </button>
        ) : (
          <span className={clamped < -5 ? 'is-leaning' : ''}>{leftLabel}</span>
        )}
        <span className="red-meter-pulse">{t('pulse')}</span>
        {onVoteRight ? (
          <button
            type="button"
            onClick={onVoteRight}
            className={clamped > 5 || selectedSide === 'right' ? 'is-leaning' : ''}
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              cursor: selectedSide ? 'default' : 'pointer',
              font: 'inherit',
              letterSpacing: 'inherit',
              textTransform: 'inherit',
              color: selectedSide === 'right' ? '#DC2626' : 'inherit'
            }}
          >
            {rightLabel}
          </button>
        ) : (
          <span className={clamped > 5 ? 'is-leaning' : ''}>{rightLabel}</span>
        )}
      </div>
    </div>
  );
}
