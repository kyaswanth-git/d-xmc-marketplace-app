'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { ClientSDK } from '@sitecore-marketplace-sdk/client';
import { useMarketplaceClient } from '@/src/utils/hooks/useMarketplaceClient';
import CurrentSEOStatus from '@/src/components/seo-helper/CurrentSEOStatus';
import AISuggestionsPanel from '@/src/components/seo-helper/AISuggestions';
import KeywordAnalysis from '@/src/components/seo-helper/KeywordAnalysis';
import CombinedScorePanel from '@/src/components/seo-helper/CombinedScore';
import AccessibilityScore from '@/src/components/seo-helper/accessibility/AccessibilityScore';
import AccessibilityChecklist from '@/src/components/seo-helper/accessibility/AccessibilityChecklist';
import AccessibilitySuggestions from '@/src/components/seo-helper/accessibility/AccessibilitySuggestions';
import WCAGSummary from '@/src/components/seo-helper/accessibility/WCAGSummary';
import { runAccessibilityChecks } from '@/src/components/seo-helper/accessibility/accessibilityEngine';
import type { AccessibilityResult } from '@/src/components/seo-helper/accessibility/types';
import {
  calculateLocalSEOScore,
  type CurrentSEO,
  type AISuggestions,
  type ApplyStatus,
} from '@/src/components/seo-helper/types';

const stripHtml = (html: string): string =>
  html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();

async function getAppContext(c: ClientSDK): Promise<string | null> {
  const res: any = await c.query('application.context');
  return (
    res.data?.resourceAccess?.[0]?.context?.live ??
    res.data?.resourceAccess?.[0]?.context?.preview ??
    null
  );
}

async function getPagesContext(c: ClientSDK) {
  const res: any = await c.query('pages.context');
  return res.data as {
    pageInfo: {
      id: string;
      language: string;
      displayName: string;
      route: string;
      path: string;
      presentationDetails: string;
    };
  } | null;
}

async function runGraphQL(c: ClientSDK, sitecoreContextId: string, body: object) {
  const response: any = await c.mutate('xmc.authoring.graphql', {
    params: { query: { sitecoreContextId }, body },
  });
  return response.data?.data ?? null;
}

// Meta field name mapping — add field name variants to match your Sitecore templates
const META_TITLE_FIELDS = ['MetaTitle', 'Browser Title', 'BrowserTitle', 'Meta Title', 'SeoTitle', 'Title Tag'];
const META_DESCRIPTION_FIELDS = ['MetaDescription', 'Meta Description', 'SeoDescription', 'Description'];
const META_KEYWORDS_FIELDS = ['MetaKeywords', 'Meta Keywords', 'Keywords', 'SeoKeywords'];

// Apply field name mapping — possible field names for writing back via mutation
const APPLY_META_TITLE_FIELD = ['MetaTitle', 'Meta Title'];
const APPLY_META_DESCRIPTION_FIELD = ['MetaDescription', 'Meta Description'];
const APPLY_META_KEYWORDS_FIELD = ['MetaKeywords', 'Meta Keywords'];

const resolveFieldName = (candidates: string[], matched: string): string =>
  matched && candidates.includes(matched) ? matched : candidates[0];

const EXCLUDE_FIELDS = new Set([
  'image', 'backgroundcolor', 'cta', 'navigationfilter',
  'page design', 'sxatags', 'locations', 'signature', 'key',
  'partialdesigns', 'base partial design', 'multilisttest',
]);

export default function SEOHelperPanel() {
  const { client, isInitialized, isLoading, error } = useMarketplaceClient();

  const [pageItemId, setPageItemId] = useState<string | null>(null);
  const [pageName, setPageName] = useState('');
  const [currentSEO, setCurrentSEO] = useState<CurrentSEO | null>(null);
  const [isSEOLoading, setIsSEOLoading] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<AISuggestions | null>(null);
  const [isAnalysing, setIsAnalysing] = useState(false);
  const [analyseError, setAnalyseError] = useState<string | null>(null);
  const [applyStatus, setApplyStatus] = useState<ApplyStatus>('idle');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<'success' | 'error'>('success');
  const [editedTitle, setEditedTitle] = useState('');
  const [editedDescription, setEditedDescription] = useState('');
  const [matchedFieldNames, setMatchedFieldNames] = useState({ title: '', description: '', keywords: '' });
  const [accessibilityResult, setAccessibilityResult] = useState<AccessibilityResult | null>(null);
  const [rawFields, setRawFields] = useState<{ name: string; value: string }[]>([]);

  const clientRef = useRef(client);
  useEffect(() => { clientRef.current = client; }, [client]);

  const fetchCurrentSEO = useCallback(async (c: ClientSDK, sitecoreContextId: string, pagePath: string, language: string) => {
    setIsSEOLoading(true);
    try {
      const data = await runGraphQL(c, sitecoreContextId, {
        query: `
          query GetSEOFields($path: String!, $language: String!) {
            item(where: { path: $path, language: $language, database: "master" }) {
              fields(ownFields: false, excludeStandardFields: true) {
                nodes { name value }
              }
            }
          }
        `,
        variables: { path: pagePath, language },
      });

      const fields = data?.item?.fields?.nodes ?? [];

      const titleField = fields.find((f: any) => META_TITLE_FIELDS.includes(f.name));
      const descField = fields.find((f: any) => META_DESCRIPTION_FIELDS.includes(f.name));
      const kwField = fields.find((f: any) => META_KEYWORDS_FIELDS.includes(f.name));

      setMatchedFieldNames({
        title: titleField?.name ?? '',
        description: descField?.name ?? '',
        keywords: kwField?.name ?? '',
      });

      setCurrentSEO({
        metaTitle: titleField?.value ?? '',
        metaDescription: descField?.value ?? '',
        metaKeywords: kwField?.value ?? '',
      });
    } catch {
      // SEO fetch failed — user can retry via refresh
    } finally {
      setIsSEOLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!client || !isInitialized) return;

    console.log('SEO Helper - by YK');

    const init = async () => {
      try {
        const [contextId, pagesCtx] = await Promise.all([
          getAppContext(client),
          getPagesContext(client),
        ]);

        const itemId = pagesCtx?.pageInfo?.id ?? null;
        const pagePath = pagesCtx?.pageInfo?.path ?? null;
        const lang = pagesCtx?.pageInfo?.language ?? 'en';
        const name = pagesCtx?.pageInfo?.displayName ?? '';

        setPageItemId(itemId);
        setPageName(name);

        if (contextId && pagePath) {
          fetchCurrentSEO(client, contextId, pagePath, lang);
        }
      } catch {
        // Initialization failed — panel will show waiting state
      }
    };
    init();

    client.query('pages.context', {
      subscribe: true,
      onSuccess: (pagesContext: any) => {
        const itemId = pagesContext?.pageInfo?.id ?? null;
        const pagePath = pagesContext?.pageInfo?.path ?? null;
        const name = pagesContext?.pageInfo?.displayName ?? '';
        setPageItemId(itemId);
        setPageName(name);
        setAiSuggestions(null);
        setCurrentSEO(null);
        setAnalyseError(null);
        setAccessibilityResult(null);
        setRawFields([]);
        if (pagePath && clientRef.current) {
          getAppContext(clientRef.current).then((ctxId) => {
            if (ctxId) {
              fetchCurrentSEO(clientRef.current!, ctxId, pagePath, pagesContext?.pageInfo?.language ?? 'en');
            }
          });
        }
      },
    }).catch(() => {});
  }, [client, isInitialized, fetchCurrentSEO]);

  const fetchAllPageFields = useCallback(async (): Promise<string> => {
    if (!clientRef.current) return '';

    const c = clientRef.current;
    const [contextId, pagesCtx] = await Promise.all([
      getAppContext(c),
      getPagesContext(c),
    ]);

    const pagePath = pagesCtx?.pageInfo?.path;
    const language = pagesCtx?.pageInfo?.language ?? 'en';
    const presentationDetails = (pagesCtx?.pageInfo as any)?.presentationDetails;

    if (!contextId || !pagePath) return '';

    let datasourcePaths: string[] = [];
    try {
      const pd = JSON.parse(presentationDetails || '{}');
      const renderings = pd.devices?.[0]?.renderings ?? [];
      datasourcePaths = renderings
        .map((r: any) => r.dataSource)
        .filter((ds: any) => ds && typeof ds === 'string' && ds.length > 0)
        .map((ds: string) =>
          ds.startsWith('local:') ? pagePath + ds.replace('local:', '') : ds
        );
    } catch {
      // Presentation details unavailable — continue with page item only
    }

    const escapeGql = (s: string) => s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

    const fragments = [
      `page: item(where: { path: "${escapeGql(pagePath)}", language: "${escapeGql(language)}", database: "master" }) {
        name
        fields(ownFields: false, excludeStandardFields: true) { nodes { name value } }
      }`
    ];

    datasourcePaths.forEach((dsPath, i) => {
      fragments.push(
        `ds${i}: item(where: { path: "${escapeGql(dsPath)}", language: "${escapeGql(language)}", database: "master" }) {
          name
          fields(ownFields: false, excludeStandardFields: true) { nodes { name value } }
        }`
      );
    });

    const query = `query GetAllContent {\n${fragments.join('\n')}\n}`;
    const data = await runGraphQL(c, contextId, { query });

    if (!data) return '';

    const allFields: { name: string; value: string }[] = [];
    for (const key of Object.keys(data)) {
      const item = data[key];
      if (item?.fields?.nodes) {
        allFields.push(...item.fields.nodes);
      }
    }

    setRawFields(allFields);

    return allFields
      .filter((f: any) => {
        const name = (f.name ?? '').toLowerCase();
        if (EXCLUDE_FIELDS.has(name)) return false;
        if (!f.value || f.value.trim().length === 0) return false;
        if (f.value.trim().startsWith('{') && f.value.includes('"id"')) return false;
        return true;
      })
      .map((f: any) => stripHtml(f.value))
      .filter((v: string) => v.trim().length > 5)
      .join(' ');
  }, []);

  // Run accessibility checks automatically when rawFields update
  useEffect(() => {
    if (rawFields.length > 0) {
      const result = runAccessibilityChecks(rawFields);
      setAccessibilityResult(result);
    }
  }, [rawFields]);

  const handleAnalyse = useCallback(async () => {
    setIsAnalysing(true);
    setAnalyseError(null);
    setAiSuggestions(null);

    try {
      const textContent = await fetchAllPageFields();

      if (!textContent || textContent.trim().length === 0) {
        setAnalyseError('No text content found on this page. Make sure the page has text fields with content saved in Sitecore.');
        setIsAnalysing(false);
        return;
      }

      const res = await fetch('/api/generate-seo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pageName,
          textContent,
          metaTitle: currentSEO?.metaTitle ?? '',
          metaDescription: currentSEO?.metaDescription ?? '',
          metaKeywords: currentSEO?.metaKeywords ?? '',
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setAnalyseError(errData.error || 'Failed to generate SEO suggestions. Please try again.');
        setIsAnalysing(false);
        return;
      }

      const data: AISuggestions = await res.json();
      setAiSuggestions(data);
      setEditedTitle(data.metaTitle);
      setEditedDescription(data.metaDescription);
    } catch {
      setAnalyseError('Failed to generate SEO suggestions. Please try again.');
    } finally {
      setIsAnalysing(false);
    }
  }, [fetchAllPageFields, pageName, currentSEO]);

  const applyToSitecore = useCallback(
    async (fields: { name: string; value: string }[]): Promise<boolean> => {
      if (!clientRef.current) return false;
      const c = clientRef.current;

      setApplyStatus('loading');
      try {
        const [contextId, pagesCtx] = await Promise.all([getAppContext(c), getPagesContext(c)]);
        const itemId = pagesCtx?.pageInfo?.id;
        const pagePath = pagesCtx?.pageInfo?.path;
        const language = pagesCtx?.pageInfo?.language ?? 'en';
        if (!contextId || !itemId) { setApplyStatus('error'); return false; }

        const fieldsList = fields
          .map(f => `{ name: "${f.name.replace(/"/g, '\\"')}", value: "${f.value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')}" }`)
          .join(', ');

        const data = await runGraphQL(c, contextId, {
          query: `
            mutation UpdateSEOFields {
              updateItem(input: {
                itemId: "${itemId}",
                language: "${language}",
                fields: [${fieldsList}]
              }) {
                item { itemId name }
              }
            }
          `,
        });

        if (data?.updateItem?.item) {
          if (pagePath) {
            await fetchCurrentSEO(c, contextId, pagePath, language);
          }
          setApplyStatus('success');
          showToast('SEO fields updated successfully!', 'success');
          return true;
        }
        setApplyStatus('error');
        showToast('Failed to update. Please try again.', 'error');
        return false;
      } catch {
        setApplyStatus('error');
        showToast('Failed to update. Please try again.', 'error');
        return false;
      }
    },
    [fetchCurrentSEO]
  );

  const showToast = (msg: string, type: 'success' | 'error') => {
    setToastMessage(msg);
    setToastType(type);
    if (type === 'success') {
      setTimeout(() => {
        setToastMessage(null);
        setApplyStatus('idle');
      }, 3000);
    }
  };

  const dismissToast = () => {
    setToastMessage(null);
    setApplyStatus('idle');
  };

  const handleRefresh = useCallback(() => {
    setAiSuggestions(null);
    setAnalyseError(null);
    if (clientRef.current) {
      Promise.all([getAppContext(clientRef.current), getPagesContext(clientRef.current)]).then(
        ([ctxId, pagesCtx]) => {
          const pagePath = pagesCtx?.pageInfo?.path;
          if (ctxId && pagePath) {
            fetchCurrentSEO(clientRef.current!, ctxId, pagePath, pagesCtx?.pageInfo?.language ?? 'en');
          }
        }
      );
    }
  }, [fetchCurrentSEO]);

  const handleApplyTitle = async (value: string) => {
    await applyToSitecore([{ name: resolveFieldName(APPLY_META_TITLE_FIELD, matchedFieldNames.title), value }]);
  };

  const handleApplyDescription = async (value: string) => {
    await applyToSitecore([{ name: resolveFieldName(APPLY_META_DESCRIPTION_FIELD, matchedFieldNames.description), value }]);
  };

  const handleApplyKeywords = async (keywords: string[]) => {
    await applyToSitecore([{ name: resolveFieldName(APPLY_META_KEYWORDS_FIELD, matchedFieldNames.keywords), value: keywords.join(', ') }]);
  };

  const handleApplyAll = async (title: string, desc: string, keywords: string[]) => {
    await applyToSitecore([
      { name: resolveFieldName(APPLY_META_TITLE_FIELD, matchedFieldNames.title), value: title },
      { name: resolveFieldName(APPLY_META_DESCRIPTION_FIELD, matchedFieldNames.description), value: desc },
      { name: resolveFieldName(APPLY_META_KEYWORDS_FIELD, matchedFieldNames.keywords), value: keywords.join(', ') },
    ]);
  };

  // Loading / error states
  if (isLoading) return <p style={msgStyle}>Loading...</p>;
  if (error) return <p style={{ ...msgStyle, color: 'red' }}>Failed to connect to Sitecore. Please try again.</p>;
  if (!isInitialized) return <p style={msgStyle}>Waiting for Sitecore...</p>;

  const localScore = currentSEO ? calculateLocalSEOScore(currentSEO) : 0;

  return (
    <div style={containerStyle}>
      {/* Toast */}
      {toastMessage && (
        <div
          style={{
            ...toastStyle,
            background: toastType === 'success' ? '#d4edda' : '#f8d7da',
            color: toastType === 'success' ? '#155724' : '#721c24',
            border: `1px solid ${toastType === 'success' ? '#c3e6cb' : '#f5c6cb'}`,
          }}
        >
          <span>{toastMessage}</span>
          {toastType === 'error' && (
            <span onClick={dismissToast} style={toastDismissStyle}>✕</span>
          )}
        </div>
      )}

      {/* Combined Score */}
      {pageItemId && (
        <CombinedScorePanel
          seoScore={aiSuggestions?.seoScore ?? (currentSEO ? localScore : null)}
          accessibilityScore={accessibilityResult?.score ?? null}
        />
      )}

      {/* Header */}
      <div style={headerStyle}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>🔍 SEO Helper</h2>
          {pageName && (
            <div style={{ fontSize: '0.72rem', color: '#888', marginTop: 2 }}>{pageName}</div>
          )}
        </div>
        <button onClick={handleRefresh} style={refreshBtnStyle} title="Refresh" type="button">
          ↻
        </button>
      </div>

      {!pageItemId && (
        <p style={{ fontSize: '0.8rem', color: '#999', textAlign: 'center', padding: '20px 0' }}>
          Waiting for page context...
        </p>
      )}

      {/* Current SEO Status */}
      {pageItemId && (
        <CurrentSEOStatus
          currentSEO={currentSEO}
          isLoading={isSEOLoading}
          localScore={localScore}
        />
      )}

      {/* Analyse Button */}
      {pageItemId && (
        <button
          onClick={handleAnalyse}
          disabled={!pageItemId || isAnalysing}
          style={{
            ...analyseBtnStyle,
            opacity: !pageItemId || isAnalysing ? 0.6 : 1,
            cursor: !pageItemId || isAnalysing ? 'not-allowed' : 'pointer',
          }}
          type="button"
        >
          {isAnalysing ? '⏳ Analysing your page content...' : '✨ Analyse with AI'}
        </button>
      )}

      {/* Analyse Error */}
      {analyseError && (
        <div style={analyseErrorStyle}>
          <div>{analyseError}</div>
          <button onClick={handleAnalyse} style={retryBtnStyle} type="button">
            Try Again
          </button>
        </div>
      )}

      {/* AI Suggestions */}
      {aiSuggestions && (
        <>
          <AISuggestionsPanel
            suggestions={aiSuggestions}
            onApplyTitle={handleApplyTitle}
            onApplyDescription={handleApplyDescription}
            onApplyKeywords={handleApplyKeywords}
            onApplyAll={handleApplyAll}
            applyStatus={applyStatus}
          />

          <KeywordAnalysis
            suggestions={aiSuggestions}
            editedTitle={editedTitle}
            editedDescription={editedDescription}
          />

          {/* Accessibility Suggestions (shown after analysis) */}
          {accessibilityResult && accessibilityResult.issues.length > 0 && (
            <>
              <div style={{ borderTop: '1px solid #f0f0f0', paddingTop: 8, marginTop: 4, marginBottom: 6 }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#333', marginBottom: 4 }}>♿ Accessibility Suggestions</div>
              </div>
              <AccessibilitySuggestions issues={accessibilityResult.issues} />
            </>
          )}
        </>
      )}

      {/* Accessibility Section */}
      {accessibilityResult && (
        <>
          <div style={{ borderTop: '1px solid #f0f0f0', paddingTop: 8, marginTop: 4, marginBottom: 8 }}>
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#333', marginBottom: 6 }}>♿ Accessibility</div>
          </div>
          <AccessibilityScore result={accessibilityResult} />
          <AccessibilityChecklist checks={accessibilityResult.checks} />
          <WCAGSummary checks={accessibilityResult.checks} />
        </>
      )}
    </div>
  );
}

// ---- Styles ----
const containerStyle: React.CSSProperties = {
  maxWidth: 320,
  margin: '0 auto',
  fontFamily: 'sans-serif',
  padding: 12,
  boxSizing: 'border-box',
  position: 'relative',
};

const msgStyle: React.CSSProperties = {
  textAlign: 'center',
  padding: 40,
  fontFamily: 'sans-serif',
  color: '#555',
};

const headerStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'flex-start',
  marginBottom: 12,
};

const refreshBtnStyle: React.CSSProperties = {
  background: 'none',
  border: '1px solid #ccc',
  borderRadius: 4,
  padding: '4px 8px',
  fontSize: '1rem',
  cursor: 'pointer',
  color: '#555',
};

const analyseBtnStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 0',
  fontSize: '0.85rem',
  fontWeight: 700,
  background: '#eb1f1f',
  color: '#fff',
  border: 'none',
  borderRadius: 4,
  marginBottom: 10,
};

const analyseErrorStyle: React.CSSProperties = {
  background: '#fff3cd',
  border: '1px solid #ffc107',
  borderRadius: 4,
  padding: 10,
  fontSize: '0.78rem',
  color: '#856404',
  marginBottom: 10,
};

const retryBtnStyle: React.CSSProperties = {
  marginTop: 6,
  padding: '4px 12px',
  fontSize: '0.72rem',
  fontWeight: 600,
  background: '#eb1f1f',
  color: '#fff',
  border: 'none',
  borderRadius: 3,
  cursor: 'pointer',
};

const toastStyle: React.CSSProperties = {
  position: 'sticky',
  top: 0,
  zIndex: 100,
  padding: '8px 12px',
  borderRadius: 4,
  fontSize: '0.78rem',
  fontWeight: 600,
  marginBottom: 10,
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
};

const toastDismissStyle: React.CSSProperties = {
  cursor: 'pointer',
  fontWeight: 700,
  marginLeft: 8,
  fontSize: '0.85rem',
};
