'use client';

import type { AISuggestions } from './types';

interface KeywordAnalysisProps {
  suggestions: AISuggestions;
  editedTitle: string;
  editedDescription: string;
}

export default function KeywordAnalysis({ suggestions, editedTitle, editedDescription }: KeywordAnalysisProps) {
  const primary = suggestions.primaryKeyword.toLowerCase();
  const titleContains = editedTitle.toLowerCase().includes(primary);
  const descContains = editedDescription.toLowerCase().includes(primary);

  return (
    <div style={sectionStyle}>
      <h3 style={sectionTitleStyle}>🔑 Keyword Analysis</h3>

      {/* Primary Keyword */}
      <div style={primaryBoxStyle}>
        <div style={{ fontSize: '0.7rem', color: '#888', marginBottom: 2 }}>Primary Keyword</div>
        <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#333' }}>
          {suggestions.primaryKeyword}
        </div>
      </div>

      {/* All Keywords */}
      <div style={{ marginTop: 10 }}>
        <div style={{ fontSize: '0.72rem', fontWeight: 600, color: '#555', marginBottom: 4 }}>All Keywords</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          {suggestions.keywords.map((kw, i) => (
            <span key={i} style={readOnlyTagStyle}>{kw}</span>
          ))}
        </div>
      </div>

      {/* Presence checks */}
      <div style={{ marginTop: 12, borderTop: '1px solid #eee', paddingTop: 8 }}>
        <div style={{ fontSize: '0.72rem', fontWeight: 600, color: '#555', marginBottom: 6 }}>Keyword Presence</div>
        <div style={{ fontSize: '0.75rem', color: '#444', marginBottom: 3 }}>
          {titleContains ? '✅' : '❌'} Primary keyword in title
        </div>
        <div style={{ fontSize: '0.75rem', color: '#444' }}>
          {descContains ? '✅' : '❌'} Primary keyword in description
        </div>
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

const primaryBoxStyle: React.CSSProperties = {
  background: '#fff3cd',
  border: '1px solid #ffc107',
  borderRadius: 4,
  padding: '8px 10px',
};

const readOnlyTagStyle: React.CSSProperties = {
  display: 'inline-block',
  background: '#e8e8e8',
  padding: '3px 8px',
  borderRadius: 12,
  fontSize: '0.72rem',
  color: '#333',
};
