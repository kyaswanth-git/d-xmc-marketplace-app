'use client';

import type { CurrentSEO } from './types';
import CharacterCounter from './CharacterCounter';

interface CurrentSEOStatusProps {
  currentSEO: CurrentSEO | null;
  isLoading: boolean;
  localScore: number;
}

export default function CurrentSEOStatus({ currentSEO, isLoading, localScore }: CurrentSEOStatusProps) {
  if (isLoading) {
    return <div style={sectionStyle}><p style={{ color: '#888', fontSize: '0.8rem' }}>Loading current SEO data...</p></div>;
  }

  if (!currentSEO) {
    return null;
  }

  const scoreColor = localScore >= 80 ? '#28a745' : localScore >= 50 ? '#f0ad4e' : '#dc3545';

  const checks = [
    { label: 'Meta title exists', pass: currentSEO.metaTitle.length > 0 },
    { label: 'Meta title is 50–60 characters', pass: currentSEO.metaTitle.length >= 50 && currentSEO.metaTitle.length <= 60 },
    { label: 'Meta description exists', pass: currentSEO.metaDescription.length > 0 },
    { label: 'Meta description is 150–160 characters', pass: currentSEO.metaDescription.length >= 150 && currentSEO.metaDescription.length <= 160 },
    { label: 'Meta keywords exist', pass: currentSEO.metaKeywords.length > 0 },
  ];

  return (
    <div style={sectionStyle}>
      <h3 style={sectionTitleStyle}>📊 Current SEO Status</h3>

      {/* Meta Title */}
      <div style={fieldRowStyle}>
        <div style={fieldHeaderStyle}>
          <span style={fieldLabelStyle}>Meta Title</span>
          {currentSEO.metaTitle.length > 0 && (
            <CharacterCounter count={currentSEO.metaTitle.length} min={50} max={60} />
          )}
        </div>
        <div style={fieldValueStyle}>
          {currentSEO.metaTitle || <span style={notSetStyle}>Not set</span>}
        </div>
      </div>

      {/* Meta Description */}
      <div style={fieldRowStyle}>
        <div style={fieldHeaderStyle}>
          <span style={fieldLabelStyle}>Meta Description</span>
          {currentSEO.metaDescription.length > 0 && (
            <CharacterCounter count={currentSEO.metaDescription.length} min={150} max={160} />
          )}
        </div>
        <div style={fieldValueStyle}>
          {currentSEO.metaDescription || <span style={notSetStyle}>Not set</span>}
        </div>
      </div>

      {/* Meta Keywords */}
      <div style={fieldRowStyle}>
        <div style={fieldHeaderStyle}>
          <span style={fieldLabelStyle}>Meta Keywords</span>
        </div>
        <div style={fieldValueStyle}>
          {currentSEO.metaKeywords || <span style={notSetStyle}>Not set</span>}
        </div>
      </div>

      {/* Local Score */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
        <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>Current Score:</span>
        <span style={{
          background: scoreColor,
          color: '#fff',
          padding: '2px 10px',
          borderRadius: 10,
          fontSize: '0.75rem',
          fontWeight: 700,
        }}>
          {localScore}/100
        </span>
      </div>

      {/* SEO Checklist */}
      <div style={{ marginTop: 12, borderTop: '1px solid #eee', paddingTop: 10 }}>
        <div style={{ fontSize: '0.75rem', fontWeight: 600, marginBottom: 6, color: '#555' }}>SEO Checklist</div>
        {checks.map((c, i) => (
          <div key={i} style={{ fontSize: '0.75rem', marginBottom: 3, color: '#444' }}>
            {c.pass ? '✅' : '❌'} {c.label}
          </div>
        ))}
      </div>
    </div>
  );
}

const sectionStyle: React.CSSProperties = {
  background: '#f9f9f9',
  borderRadius: 6,
  padding: 12,
  marginBottom: 10,
};

const sectionTitleStyle: React.CSSProperties = {
  fontSize: '0.85rem',
  fontWeight: 700,
  margin: 0,
  marginBottom: 10,
};

const fieldRowStyle: React.CSSProperties = {
  marginBottom: 8,
  paddingBottom: 8,
  borderBottom: '1px solid #eee',
};

const fieldHeaderStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: 3,
};

const fieldLabelStyle: React.CSSProperties = {
  fontSize: '0.75rem',
  fontWeight: 600,
  color: '#555',
};

const fieldValueStyle: React.CSSProperties = {
  fontSize: '0.78rem',
  color: '#333',
  wordBreak: 'break-word',
  lineHeight: 1.4,
};

const notSetStyle: React.CSSProperties = {
  color: '#bbb',
  fontStyle: 'italic',
};
