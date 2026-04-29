'use client';

import { useState, useEffect } from 'react';
import type { AISuggestions as AISuggestionsType, ApplyStatus } from './types';
import CharacterCounter from './CharacterCounter';

interface AISuggestionsProps {
  suggestions: AISuggestionsType;
  onApplyTitle: (value: string) => Promise<void>;
  onApplyDescription: (value: string) => Promise<void>;
  onApplyKeywords: (keywords: string[]) => Promise<void>;
  onApplyAll: (title: string, desc: string, keywords: string[]) => Promise<void>;
  applyStatus: ApplyStatus;
}

export default function AISuggestions({
  suggestions,
  onApplyTitle,
  onApplyDescription,
  onApplyKeywords,
  onApplyAll,
  applyStatus,
}: AISuggestionsProps) {
  const [editedTitle, setEditedTitle] = useState(suggestions.metaTitle);
  const [editedDescription, setEditedDescription] = useState(suggestions.metaDescription);
  const [editedKeywords, setEditedKeywords] = useState<string[]>(suggestions.keywords);
  // Track which individual button is saving so only that button shows "Saving..."
  const [savingField, setSavingField] = useState<'title' | 'description' | 'keywords' | 'all' | null>(null);

  useEffect(() => {
    setEditedTitle(suggestions.metaTitle);
    setEditedDescription(suggestions.metaDescription);
    setEditedKeywords(suggestions.keywords);
  }, [suggestions]);

  const removeKeyword = (index: number) => {
    setEditedKeywords((prev) => prev.filter((_, i) => i !== index));
  };

  const scoreColor = suggestions.seoScore >= 80 ? '#28a745' : suggestions.seoScore >= 50 ? '#f0ad4e' : '#dc3545';
  const isAnySaving = savingField !== null;

  const handleApply = async (field: 'title' | 'description' | 'keywords' | 'all') => {
    setSavingField(field);
    try {
      if (field === 'title') await onApplyTitle(editedTitle);
      else if (field === 'description') await onApplyDescription(editedDescription);
      else if (field === 'keywords') await onApplyKeywords(editedKeywords);
      else await onApplyAll(editedTitle, editedDescription, editedKeywords);
    } finally {
      setSavingField(null);
    }
  };

  return (
    <div style={sectionStyle}>
      <h3 style={sectionTitleStyle}>✨ AI Suggestions</h3>

      {/* Score */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
        <div style={{
          width: 48,
          height: 48,
          borderRadius: '50%',
          background: scoreColor,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#fff',
          fontWeight: 700,
          fontSize: '0.9rem',
        }}>
          {suggestions.seoScore}
        </div>
        <div>
          <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>AI Score: {suggestions.seoScore}/100</div>
          <div style={{ fontSize: '0.7rem', color: '#888' }}>Based on content quality analysis</div>
        </div>
      </div>

      {/* Suggested Meta Title */}
      <div style={fieldBlockStyle}>
        <div style={fieldBlockHeaderStyle}>
          <span style={fieldBlockLabelStyle}>Suggested Meta Title</span>
          <CharacterCounter count={editedTitle.length} min={50} max={60} />
        </div>
        <input
          type="text"
          value={editedTitle}
          onChange={(e) => setEditedTitle(e.target.value)}
          style={inputStyle}
        />
        <button
          onClick={() => handleApply('title')}
          disabled={isAnySaving}
          style={applyBtnSmallStyle}
          type="button"
        >
          {savingField === 'title' ? 'Saving...' : 'Apply Title'}
        </button>
      </div>

      {/* Suggested Meta Description */}
      <div style={fieldBlockStyle}>
        <div style={fieldBlockHeaderStyle}>
          <span style={fieldBlockLabelStyle}>Suggested Meta Description</span>
          <CharacterCounter count={editedDescription.length} min={150} max={160} />
        </div>
        <textarea
          value={editedDescription}
          onChange={(e) => setEditedDescription(e.target.value)}
          rows={3}
          style={{ ...inputStyle, resize: 'vertical' }}
        />
        <button
          onClick={() => handleApply('description')}
          disabled={isAnySaving}
          style={applyBtnSmallStyle}
          type="button"
        >
          {savingField === 'description' ? 'Saving...' : 'Apply Description'}
        </button>
      </div>

      {/* Suggested Keywords */}
      <div style={fieldBlockStyle}>
        <span style={fieldBlockLabelStyle}>Suggested Keywords</span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
          {editedKeywords.map((kw, i) => (
            <span key={i} style={tagStyle}>
              {kw}
              <span
                onClick={() => removeKeyword(i)}
                style={tagRemoveStyle}
                title="Remove keyword"
              >
                ✕
              </span>
            </span>
          ))}
        </div>
        <button
          onClick={() => handleApply('keywords')}
          disabled={isAnySaving}
          style={applyBtnSmallStyle}
          type="button"
        >
          {savingField === 'keywords' ? 'Saving...' : 'Apply Keywords'}
        </button>
      </div>

      {/* Improvement Suggestions */}
      {suggestions.suggestions.length > 0 && (
        <div style={fieldBlockStyle}>
          <span style={fieldBlockLabelStyle}>Improvement Suggestions</span>
          <ul style={{ margin: '6px 0 0 0', paddingLeft: 18 }}>
            {suggestions.suggestions.map((s, i) => (
              <li key={i} style={{ fontSize: '0.75rem', color: '#444', marginBottom: 4, lineHeight: 1.4 }}>
                {s}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Apply All */}
      <button
        onClick={() => handleApply('all')}
        disabled={isAnySaving}
        style={{
          ...applyAllBtnStyle,
          opacity: isAnySaving ? 0.6 : 1,
          cursor: isAnySaving ? 'not-allowed' : 'pointer',
        }}
        type="button"
      >
        {savingField === 'all' ? 'Saving...' : '✅ Apply All to Sitecore'}
      </button>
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
  marginBottom: 12,
};

const fieldBlockStyle: React.CSSProperties = {
  marginBottom: 12,
  paddingBottom: 10,
  borderBottom: '1px solid #eee',
};

const fieldBlockHeaderStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: 4,
};

const fieldBlockLabelStyle: React.CSSProperties = {
  fontSize: '0.75rem',
  fontWeight: 600,
  color: '#555',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '6px 8px',
  fontSize: '0.8rem',
  border: '1px solid #ccc',
  borderRadius: 4,
  outline: 'none',
  fontFamily: 'sans-serif',
  boxSizing: 'border-box',
  marginTop: 2,
};

const applyBtnSmallStyle: React.CSSProperties = {
  marginTop: 6,
  padding: '4px 12px',
  fontSize: '0.7rem',
  fontWeight: 600,
  background: '#eb1f1f',
  color: '#fff',
  border: 'none',
  borderRadius: 3,
  cursor: 'pointer',
};

const applyAllBtnStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 0',
  fontSize: '0.85rem',
  fontWeight: 700,
  background: '#eb1f1f',
  color: '#fff',
  border: 'none',
  borderRadius: 4,
  marginTop: 4,
};

const tagStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  background: '#e8e8e8',
  padding: '3px 8px',
  borderRadius: 12,
  fontSize: '0.72rem',
  color: '#333',
};

const tagRemoveStyle: React.CSSProperties = {
  cursor: 'pointer',
  color: '#eb1f1f',
  fontWeight: 700,
  fontSize: '0.7rem',
};
