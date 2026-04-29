'use client';

import type { AccessibilityCheckResult } from './types';

interface WCAGSummaryProps {
  checks: AccessibilityCheckResult[];
}

export default function WCAGSummary({ checks }: WCAGSummaryProps) {
  const levels = [
    { key: 'A' as const, label: 'Level A' },
    { key: 'AA' as const, label: 'Level AA' },
    { key: 'AAA' as const, label: 'Level AAA' },
  ];

  const getSummary = (level: string) => {
    const filtered = checks.filter(c => c.wcagLevel === level && c.status !== 'na');
    const passed = filtered.filter(c => c.status === 'pass').length;
    const failed = filtered.filter(c => c.status === 'fail').length;
    const warnings = filtered.filter(c => c.status === 'warning').length;
    const total = filtered.length;

    let statusText = '✅ Passed';
    let bgColor = '#dcfce7';
    let textColor = '#166534';

    if (failed > 0) {
      statusText = `🔴 ${failed} failed`;
      bgColor = '#fee2e2';
      textColor = '#991b1b';
    } else if (warnings > 0) {
      statusText = `🟠 ${warnings} warning${warnings > 1 ? 's' : ''}`;
      bgColor = '#ffedd5';
      textColor = '#9a3412';
    }

    return { passed, total, statusText, bgColor, textColor };
  };

  return (
    <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
      {levels.map(({ key, label }) => {
        const s = getSummary(key);
        return (
          <div key={key} style={{ flex: 1, background: s.bgColor, borderRadius: 4, padding: '6px 8px', textAlign: 'center' }}>
            <div style={{ fontSize: '0.65rem', fontWeight: 700, color: s.textColor, marginBottom: 2 }}>{label}</div>
            <div style={{ fontSize: '0.62rem', color: '#666' }}>{s.passed}/{s.total} passed</div>
            <div style={{ fontSize: '0.6rem', fontWeight: 600, color: s.textColor, marginTop: 1 }}>{s.statusText}</div>
          </div>
        );
      })}
    </div>
  );
}
