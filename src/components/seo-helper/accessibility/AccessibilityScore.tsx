'use client';

import type { AccessibilityResult } from './types';

interface AccessibilityScoreProps {
  result: AccessibilityResult;
}

const getScoreColor = (score: number) =>
  score >= 80 ? '#22c55e' : score >= 50 ? '#f97316' : '#ef4444';

export default function AccessibilityScore({ result }: AccessibilityScoreProps) {
  const color = getScoreColor(result.score);

  return (
    <div style={{ marginBottom: 10 }}>
      {/* Score circle */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
        <div style={{
          width: 52, height: 52, borderRadius: '50%',
          border: `3px solid ${color}`, display: 'flex', alignItems: 'center',
          justifyContent: 'center', flexDirection: 'column', flexShrink: 0,
        }}>
          <span style={{ fontSize: '1.1rem', fontWeight: 700, color, lineHeight: 1 }}>{result.score}</span>
          <span style={{ fontSize: '0.5rem', color: '#999' }}>/100</span>
        </div>
        <div>
          <div style={{ fontSize: '0.78rem', fontWeight: 600, color: '#333' }}>Accessibility Score</div>
          <div style={{ fontSize: '0.68rem', color: '#888', marginTop: 2 }}>
            {result.wordCount} words on this page
          </div>
          {result.readingGradeLevel > 0 && (
            <div style={{ fontSize: '0.68rem', color: '#888' }}>
              Reading Level: Grade {result.readingGradeLevel} — {result.readingLevelLabel}
            </div>
          )}
        </div>
      </div>

      {/* Stat badges */}
      <div style={{ display: 'flex', gap: 6 }}>
        <span style={{ ...badgeStyle, background: '#dcfce7', color: '#166534' }}>
          {result.passCount} Passed ✅
        </span>
        <span style={{ ...badgeStyle, background: '#fee2e2', color: '#991b1b' }}>
          {result.failCount} Failed ❌
        </span>
        <span style={{ ...badgeStyle, background: '#ffedd5', color: '#9a3412' }}>
          {result.warningCount} Warnings ⚠️
        </span>
      </div>
    </div>
  );
}

const badgeStyle: React.CSSProperties = {
  fontSize: '0.65rem',
  fontWeight: 600,
  padding: '2px 8px',
  borderRadius: 10,
};
