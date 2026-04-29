'use client';

import { calculateCombinedScore } from './accessibility/accessibilityEngine';

interface CombinedScoreProps {
  seoScore: number | null;
  accessibilityScore: number | null;
}

const getScoreColor = (score: number) =>
  score >= 80 ? '#22c55e' : score >= 50 ? '#f97316' : '#ef4444';

function ScoreCircle({ label, score, size = 44 }: { label: string; score: number | null; size?: number }) {
  if (score === null) {
    return (
      <div style={{ textAlign: 'center' }}>
        <div style={{ width: size, height: size, borderRadius: '50%', border: '3px solid #ddd', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto' }}>
          <span style={{ fontSize: '0.55rem', color: '#aaa' }}>...</span>
        </div>
        <div style={{ fontSize: '0.58rem', color: '#aaa', marginTop: 3 }}>{label}</div>
      </div>
    );
  }

  const color = getScoreColor(score);
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ width: size, height: size, borderRadius: '50%', border: `3px solid ${color}`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', margin: '0 auto' }}>
        <span style={{ fontSize: size > 50 ? '1.1rem' : '0.85rem', fontWeight: 700, color, lineHeight: 1 }}>{score}</span>
        {size > 50 && <span style={{ fontSize: '0.45rem', color: '#999' }}>/100</span>}
      </div>
      <div style={{ fontSize: '0.58rem', color: '#666', marginTop: 3, fontWeight: 600 }}>{label}</div>
    </div>
  );
}

export default function CombinedScorePanel({ seoScore, accessibilityScore }: CombinedScoreProps) {
  const combined = (seoScore !== null && accessibilityScore !== null)
    ? calculateCombinedScore(seoScore, accessibilityScore)
    : null;

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16, padding: '10px 0', marginBottom: 10, borderBottom: '1px solid #f0f0f0' }}>
      <ScoreCircle label="SEO" score={seoScore} size={44} />
      <ScoreCircle label="Combined" score={combined?.combinedScore ?? null} size={56} />
      <ScoreCircle label="A11y" score={accessibilityScore} size={44} />
    </div>
  );
}
