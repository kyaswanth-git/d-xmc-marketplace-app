# GitHub Copilot Prompt — SEO Helper Panel (Gemini 1.5 Flash)

Paste this entire prompt into GitHub Copilot Chat.
Use Agent mode (@workspace) for best results — it reads your full repo context.

---

I need you to build a Sitecore Marketplace SEO Helper Panel app. Read the file `SEOHelper.md` in this repo — it contains every detail. Follow it from Section 1 to Section 19 exactly.

Here is the complete context so you have everything inline as well:

---

## What you are building

A Sitecore Marketplace **Pages Context Panel** — a persistent sidebar inside Sitecore XM Cloud Page Builder that helps content authors optimise their page SEO using AI.

This is the SAME repo that already has:
- Color Picker custom field at `app/custom-field-extension/page.tsx`
- Map Picker custom field at `app/map-picker-extension/page.tsx`
- Shared hook at `@/src/utils/hooks/useMarketplaceClient`
- Already installed: `@sitecore-marketplace-sdk/client`, `@sitecore-marketplace-sdk/xmc`

Do NOT touch any existing files. Only create new files.

---

## How the app works

1. Panel opens as a sidebar in Page Builder (not a popup — it is always visible)
2. Calls `client.query("application.context")` to get `sitecoreContextId`
3. Calls `client.query("pages.context", { subscribe: true })` to get current page details — auto-updates when author navigates to a different page
4. Automatically fetches MetaTitle, MetaDescription, MetaKeywords from the current Sitecore item using Authoring GraphQL and displays them
5. Author clicks "Analyse with AI" — app fetches ALL text fields of the page, strips HTML, posts content to `/api/generate-seo`
6. Server-side route calls Google Gemini 1.5 Flash and returns JSON suggestions
7. Author reviews and edits the suggestions in the panel
8. Author clicks Apply — app writes suggestions back to Sitecore via an updateItem GraphQL mutation

---

## Critical SDK rules

This is a Pages Context Panel, NOT a Custom Field. Rules:
- Do NOT use `client.getValue()` or `client.setValue()` — those are Custom Field only
- Do NOT call `client.closeApp()` — this panel is persistent
- DO use `client.query("application.context")` and `client.query("pages.context")`
- DO use `client.mutate("xmc.authoring.graphql", ...)` for all Sitecore content reads and writes

Get sitecoreContextId:
```typescript
const sitecoreContextId = res.data?.resourceAccess?.[0]?.context?.live;
// Use .live — NOT .preview
```

Subscribe to page context:
```typescript
client.query("pages.context", {
  subscribe: true,
  onSuccess: (res) => {
    setPageItemId(res.data?.pageInfo?.id ?? null);
    setPagePath(res.data?.pageInfo?.path ?? "");
    setPageLanguage(res.data?.pageInfo?.language ?? "en");
    setPageName(res.data?.pageInfo?.displayName ?? "");
    setAiSuggestions(null);  // always reset on page change
    setCurrentSEO(null);
  }
});
```

---

## Authoring GraphQL — fetch SEO fields

```typescript
const graphqlQuery = {
  query: `
    query GetSEOFields($itemId: String!, $language: String!) {
      item(
        where: { itemId: $itemId, language: $language, database: "master" }
      ) {
        itemId
        name
        fields(ownFields: false, excludeStandardFields: true) {
          nodes { name value }
        }
      }
    }
  `,
  variables: { itemId: pageItemId, language: pageLanguage }
};

const response = await client.mutate("xmc.authoring.graphql", {
  params: { query: { sitecoreContextId }, body: graphqlQuery },
});

const fields = response.data?.data?.item?.fields?.nodes ?? [];
```

---

## Authoring GraphQL — update item mutation

```typescript
const mutation = {
  query: `
    mutation UpdateSEOFields($itemId: String!, $language: String!, $fields: [ItemFieldInput!]!) {
      updateItem(input: { itemId: $itemId, language: $language, fields: $fields }) {
        item { itemId name }
      }
    }
  `,
  variables: {
    itemId: pageItemId,
    language: pageLanguage,
    fields: [
      { name: "MetaTitle", value: editedTitle },
      { name: "MetaDescription", value: editedDescription },
      { name: "MetaKeywords", value: editedKeywords.join(", ") }
    ]
  }
};

await client.mutate("xmc.authoring.graphql", {
  params: { query: { sitecoreContextId }, body: mutation },
});
```

Field names MetaTitle, MetaDescription, MetaKeywords are case-sensitive.

---

## Gemini API route

File: `app/api/generate-seo/route.ts`

Package to install:
```bash
npm install @google/generative-ai --legacy-peer-deps
```

Environment variable needed (server-side only, never NEXT_PUBLIC_):
```
GEMINI_API_KEY=your_key_here
```

```typescript
import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

export async function POST(request: NextRequest) {
  try {
    const { pageName, textContent, metaTitle, metaDescription, metaKeywords } = await request.json();

    if (!textContent || textContent.trim().length === 0) {
      return NextResponse.json(
        { error: "No page content found. Make sure the page has text fields with content saved in Sitecore." },
        { status: 400 }
      );
    }

    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    const prompt = `You are an SEO expert. Analyse this webpage and return ONLY a raw JSON object — no markdown, no code fences, no explanation.

Page: ${pageName || "Unknown"}
Existing MetaTitle: ${metaTitle || "None"}
Existing MetaDescription: ${metaDescription || "None"}
Existing MetaKeywords: ${metaKeywords || "None"}
Content: ${textContent.substring(0, 3000)}

Return exactly this JSON structure:
{
  "metaTitle": "50-60 character title",
  "metaDescription": "150-160 character description",
  "keywords": ["kw1","kw2","kw3","kw4","kw5"],
  "primaryKeyword": "most important keyword phrase",
  "seoScore": 75,
  "suggestions": ["actionable suggestion 1","actionable suggestion 2","actionable suggestion 3"]
}`;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    const cleanJson = responseText.replace(/```json/g, "").replace(/```/g, "").trim();
    const seoData = JSON.parse(cleanJson);

    return NextResponse.json(seoData);

  } catch (error) {
    console.error("SEO generation error:", error);
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "Failed to parse AI response. Please try again." }, { status: 500 });
    }
    if (error instanceof Error && error.message.includes("429")) {
      return NextResponse.json({ error: "Rate limit reached (free tier: 15 req/min). Wait a moment and try again." }, { status: 429 });
    }
    return NextResponse.json({ error: "Failed to generate SEO suggestions. Please try again." }, { status: 500 });
  }
}
```

---

## Files to create

Create ONLY these files. Do not modify any existing files:

1. `src/components/seo-helper/types.ts`
2. `app/api/generate-seo/route.ts`
3. `src/components/seo-helper/CharacterCounter.tsx`
4. `src/components/seo-helper/CurrentSEOStatus.tsx`
5. `src/components/seo-helper/AISuggestions.tsx`
6. `src/components/seo-helper/KeywordAnalysis.tsx`
7. `app/seo-helper-extension/page.tsx`

---

## TypeScript interfaces

```typescript
// src/components/seo-helper/types.ts
export interface CurrentSEO {
  metaTitle: string;
  metaDescription: string;
  metaKeywords: string;
}

export interface AISuggestions {
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  primaryKeyword: string;
  seoScore: number;
  suggestions: string[];
}

export type ApplyStatus = "idle" | "loading" | "success" | "error";
```

---

## UI requirements

- Narrow sidebar ~320px, vertical layout only
- Primary color: `#eb1f1f`
- Font: sans-serif, no external UI library
- `'use client'` at top of every component file

Sections top to bottom:
1. Header — "🔍 SEO Helper" + page name + refresh button
2. Current SEO Status — MetaTitle, MetaDescription, MetaKeywords with character count badges + local score (X/100)
3. SEO Checklist — ✅/❌ rules: title exists, title 50–60 chars, description exists, description 150–160 chars, keywords exist
4. "✨ Analyse with AI" button — full width, #eb1f1f, disabled until pageItemId is available
5. AI Suggestions — score circle (green 80+, orange 50–79, red below 50), editable title/description/keyword fields, individual Apply buttons
6. "✅ Apply All to Sitecore" button
7. Keyword Analysis — primary keyword box, keyword tags, presence checks

Character count colours — MetaTitle: green 50–60, orange 40–49 or 61–70, red otherwise. MetaDescription: green 150–160, orange 120–149 or 161–180, red otherwise.

Loading states: spinner + "Analysing your page content..." while Gemini runs. Green toast "SEO fields updated successfully!" for 3 seconds on apply success. Red toast on error.

---

## Local SEO score function

```typescript
export const calculateLocalSEOScore = (seo: CurrentSEO): number => {
  let score = 0;
  if (seo.metaTitle.length > 0) score += 20;
  if (seo.metaTitle.length >= 50 && seo.metaTitle.length <= 60) score += 20;
  if (seo.metaDescription.length > 0) score += 20;
  if (seo.metaDescription.length >= 150 && seo.metaDescription.length <= 160) score += 20;
  if (seo.metaKeywords.length > 0) score += 20;
  return score;
};
```

---

## HTML stripping function

```typescript
const stripHtml = (html: string): string => {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
};
```

---

## 10 rules you must follow

1. Do NOT use `client.getValue()` or `client.setValue()`
2. Do NOT call `client.closeApp()`
3. Use `.live` not `.preview` for sitecoreContextId
4. `GEMINI_API_KEY` in API route only — never in client files — never NEXT_PUBLIC_
5. Reset `aiSuggestions` and `currentSEO` to null on every page change
6. Strip HTML before sending to Gemini
7. Truncate content to 3000 characters before sending to Gemini
8. No localStorage or sessionStorage — React useState only
9. All npm installs use `--legacy-peer-deps`
10. After building run `npm run build` and fix ALL TypeScript and ESLint errors before finishing



# GitHub Copilot Prompt — Add Accessibility Checker to SEO Helper Panel

Paste this entire prompt into GitHub Copilot Chat.
Use Agent mode (@workspace) for best results.

---

I need you to add an **Accessibility Checker** section to the existing SEO Helper Panel in this Sitecore Marketplace app. This must be built using ONLY the field data already fetched from Sitecore — NO new API calls, NO new packages, NO external services. Everything is pure TypeScript logic running on the existing field values.

---

## Context — What Already Exists

The SEO Helper panel is already built at `app/seo-helper-extension/page.tsx`.
It already fetches all page fields from Sitecore via `client.mutate("xmc.authoring.graphql", ...)` when the author clicks "Analyse with AI".
The fetched fields are an array of `{ name: string, value: string }` objects.
Do NOT change how fields are fetched. Do NOT add new GraphQL queries.
Do NOT change the existing SEO sections — only ADD new accessibility sections below them.

---

## What to Build

A new **Accessibility** section in the panel that:
1. Runs automatically on the same field data already fetched from Sitecore
2. Calculates an **Accessibility Score (0–100)** using pure rule-based logic
3. Shows a **WCAG Checklist** with ✅ / ❌ / ⚠️ for each rule
4. Shows **Suggestions** — plain text tips the author can act on
5. Shows a **Combined Score** (average of SEO score + Accessibility score) at the very top of the panel

No Groq API call. No fetch calls. No new npm packages. Pure TypeScript functions only.

---

## Files to CREATE (new files only)

1. `src/components/seo-helper/accessibility/types.ts`
2. `src/components/seo-helper/accessibility/accessibilityEngine.ts`
3. `src/components/seo-helper/accessibility/AccessibilityChecklist.tsx`
4. `src/components/seo-helper/accessibility/AccessibilityScore.tsx`
5. `src/components/seo-helper/accessibility/AccessibilitySuggestions.tsx`
6. `src/components/seo-helper/accessibility/WCAGSummary.tsx`
7. `src/components/seo-helper/CombinedScore.tsx`

## Files to MODIFY (minimal changes only)

1. `app/seo-helper-extension/page.tsx` — add accessibility state, pass fields to engine, render new components
2. `src/components/seo-helper/types.ts` — add new interfaces (do not remove existing ones)

---

## TypeScript Interfaces

Add these to `src/components/seo-helper/accessibility/types.ts`:

```typescript
export type WCAGLevel = "A" | "AA" | "AAA";
export type CheckStatus = "pass" | "fail" | "warning" | "na";
export type IssueSeverity = "high" | "medium" | "low";

export interface AccessibilityCheckResult {
  id: string;
  label: string;
  description: string;
  status: CheckStatus;
  wcagLevel: WCAGLevel;
  wcagCriterion: string;  // e.g. "1.1.1"
  suggestion: string | null;  // null if passed
}

export interface AccessibilityIssue {
  severity: IssueSeverity;
  category: string;
  description: string;
  suggestion: string;
  fieldName?: string;  // which Sitecore field triggered this
}

export interface AccessibilityResult {
  score: number;               // 0-100
  checks: AccessibilityCheckResult[];
  issues: AccessibilityIssue[];
  readingGradeLevel: number;   // Flesch-Kincaid grade level
  readingLevelLabel: string;   // "Easy", "Moderate", "Difficult"
  wordCount: number;
  passCount: number;
  failCount: number;
  warningCount: number;
}

export interface CombinedScore {
  seoScore: number;
  accessibilityScore: number;
  combinedScore: number;        // Math.round((seo + accessibility) / 2)
  combinedLabel: string;        // "Good", "Needs Work", "Poor"
  combinedColor: string;        // "#22c55e" | "#f97316" | "#ef4444"
}
```

---

## The Accessibility Engine

Create `src/components/seo-helper/accessibility/accessibilityEngine.ts`

This is the core logic file. It takes the raw fields array and returns an `AccessibilityResult`.

```typescript
import type { AccessibilityResult, AccessibilityCheckResult, AccessibilityIssue } from "./types";

interface SitecoreField {
  name: string;
  value: string;
}

// ── Helper: strip HTML tags ──────────────────────────────────────────
export const stripHtml = (html: string): string =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();

// ── Helper: count words ──────────────────────────────────────────────
export const countWords = (text: string): number => {
  const clean = stripHtml(text).trim();
  if (!clean) return 0;
  return clean.split(/\s+/).filter(Boolean).length;
};

// ── Helper: count syllables per word (English approximation) ────────
const countSyllables = (word: string): number => {
  word = word.toLowerCase().replace(/[^a-z]/g, "");
  if (word.length <= 3) return 1;
  word = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "");
  word = word.replace(/^y/, "");
  const matches = word.match(/[aeiouy]{1,2}/g);
  return matches ? matches.length : 1;
};

// ── Flesch-Kincaid Grade Level ───────────────────────────────────────
// Returns a grade level number e.g. 8.2 = Grade 8
// WCAG 3.1.5 recommends Grade 9 or lower for general audiences
export const calculateReadingLevel = (text: string): { grade: number; label: string } => {
  const clean = stripHtml(text);
  const sentences = clean.split(/[.!?]+/).filter(s => s.trim().length > 0);
  const words = clean.split(/\s+/).filter(Boolean);

  if (words.length < 10 || sentences.length === 0) {
    return { grade: 0, label: "Not enough content" };
  }

  const totalSyllables = words.reduce((sum, w) => sum + countSyllables(w), 0);
  const avgWordsPerSentence = words.length / sentences.length;
  const avgSyllablesPerWord = totalSyllables / words.length;

  // Flesch-Kincaid Grade Level formula
  const grade = 0.39 * avgWordsPerSentence + 11.8 * avgSyllablesPerWord - 15.59;
  const rounded = Math.round(grade * 10) / 10;

  let label = "Easy";
  if (rounded > 12) label = "Very Difficult";
  else if (rounded > 9) label = "Difficult";
  else if (rounded > 7) label = "Moderate";
  else if (rounded > 5) label = "Easy";
  else label = "Very Easy";

  return { grade: Math.max(0, rounded), label };
};

// ── Check: Image Alt Text ────────────────────────────────────────────
// WCAG 1.1.1 — Level A
const checkImageAltText = (fields: SitecoreField[]): {
  result: AccessibilityCheckResult;
  issues: AccessibilityIssue[];
} => {
  const issues: AccessibilityIssue[] = [];

  // Field names that typically contain image alt text in Sitecore
  const ALT_FIELD_KEYWORDS = ["alt", "imagealt", "image alt", "alttext", "alt text"];
  // Field names that typically indicate an image field
  const IMAGE_FIELD_KEYWORDS = ["image", "photo", "picture", "banner", "hero", "thumbnail", "icon", "logo"];

  const imageFields = fields.filter(f =>
    IMAGE_FIELD_KEYWORDS.some(kw => f.name.toLowerCase().includes(kw))
  );

  const altFields = fields.filter(f =>
    ALT_FIELD_KEYWORDS.some(kw => f.name.toLowerCase().replace(/\s/g, "").includes(kw.replace(/\s/g, "")))
  );

  // Check for image fields that have no corresponding alt field
  const missingAlt = imageFields.filter(imgField => {
    const baseName = imgField.name.toLowerCase().replace(/image|photo|picture|banner|hero/gi, "").trim();
    const hasAlt = altFields.some(a =>
      a.name.toLowerCase().includes(baseName) || a.value.trim().length > 0
    );
    return !hasAlt;
  });

  // Check for alt fields that are empty
  const emptyAlt = altFields.filter(f => f.value.trim().length === 0);

  // Check for alt fields that look like filenames
  const filenamePattern = /\.(jpg|jpeg|png|gif|webp|svg|bmp)/i;
  const filenameAlt = altFields.filter(f => filenamePattern.test(f.value));

  // Check for alt text that is too long (over 125 chars)
  const tooLongAlt = altFields.filter(f => f.value.trim().length > 125);

  emptyAlt.forEach(f => {
    issues.push({
      severity: "high",
      category: "Alt Text",
      description: `Field "${f.name}" has empty alt text`,
      suggestion: `Add descriptive alt text to "${f.name}" that explains what the image shows. Keep it under 125 characters.`,
      fieldName: f.name
    });
  });

  filenameAlt.forEach(f => {
    issues.push({
      severity: "high",
      category: "Alt Text",
      description: `Field "${f.name}" appears to use a filename as alt text: "${f.value}"`,
      suggestion: `Replace the filename in "${f.name}" with a meaningful description of the image content.`,
      fieldName: f.name
    });
  });

  tooLongAlt.forEach(f => {
    issues.push({
      severity: "low",
      category: "Alt Text",
      description: `Alt text in "${f.name}" is ${f.value.length} characters — recommended maximum is 125`,
      suggestion: `Shorten the alt text in "${f.name}" to under 125 characters while keeping it descriptive.`,
      fieldName: f.name
    });
  });

  const totalImageRelated = imageFields.length + altFields.length;
  let status: "pass" | "fail" | "warning" | "na" = "na";
  if (totalImageRelated === 0) status = "na";
  else if (emptyAlt.length > 0 || filenameAlt.length > 0 || missingAlt.length > 0) status = "fail";
  else if (tooLongAlt.length > 0) status = "warning";
  else status = "pass";

  return {
    result: {
      id: "alt-text",
      label: "Image Alt Text",
      description: altFields.length === 0 && imageFields.length === 0
        ? "No image fields detected"
        : `${altFields.filter(f => f.value.trim().length > 0 && !filenamePattern.test(f.value)).length} of ${altFields.length} alt fields populated correctly`,
      status,
      wcagLevel: "A",
      wcagCriterion: "1.1.1",
      suggestion: issues.length > 0
        ? `Fix ${issues.length} alt text issue(s) — see suggestions below`
        : null
    },
    issues
  };
};

// ── Check: Page Title ────────────────────────────────────────────────
// WCAG 2.4.2 — Level A
const checkPageTitle = (fields: SitecoreField[]): {
  result: AccessibilityCheckResult;
  issues: AccessibilityIssue[];
} => {
  const issues: AccessibilityIssue[] = [];
  const TITLE_KEYWORDS = ["title", "browser title", "page title", "metatitle", "pagetitle"];

  const titleField = fields.find(f =>
    TITLE_KEYWORDS.some(kw => f.name.toLowerCase().replace(/\s/g, "") === kw.replace(/\s/g, ""))
  );

  let status: "pass" | "fail" | "warning" = "pass";

  if (!titleField || titleField.value.trim().length === 0) {
    status = "fail";
    issues.push({
      severity: "high",
      category: "Page Title",
      description: "Page title field is empty or not found",
      suggestion: "Add a descriptive page title that clearly identifies the page content. This is critical for screen reader users."
    });
  } else if (titleField.value.trim().length < 10) {
    status = "warning";
    issues.push({
      severity: "medium",
      category: "Page Title",
      description: `Page title "${titleField.value}" is very short (${titleField.value.length} chars)`,
      suggestion: "Make the page title more descriptive — aim for at least 20 characters that clearly describe the page."
    });
  }

  return {
    result: {
      id: "page-title",
      label: "Page Title",
      description: titleField?.value.trim()
        ? `"${titleField.value.substring(0, 40)}${titleField.value.length > 40 ? "..." : ""}"`
        : "Not set",
      status,
      wcagLevel: "A",
      wcagCriterion: "2.4.2",
      suggestion: issues.length > 0 ? issues[0].suggestion : null
    },
    issues
  };
};

// ── Check: Language of Page ──────────────────────────────────────────
// WCAG 3.1.1 — Level A
// We check if a language field exists and is populated
const checkLanguageField = (fields: SitecoreField[]): {
  result: AccessibilityCheckResult;
  issues: AccessibilityIssue[];
} => {
  const issues: AccessibilityIssue[] = [];
  const LANG_KEYWORDS = ["language", "lang", "locale"];

  const langField = fields.find(f =>
    LANG_KEYWORDS.some(kw => f.name.toLowerCase().includes(kw))
  );

  const status: "pass" | "warning" = langField ? "pass" : "warning";

  if (!langField) {
    issues.push({
      severity: "medium",
      category: "Language",
      description: "No explicit language field detected on this page item",
      suggestion: "Ensure the page language is correctly set in Sitecore item properties so assistive technologies can identify the content language."
    });
  }

  return {
    result: {
      id: "language",
      label: "Page Language",
      description: langField ? `Language field found` : "No language field detected",
      status,
      wcagLevel: "A",
      wcagCriterion: "3.1.1",
      suggestion: issues.length > 0 ? issues[0].suggestion : null
    },
    issues
  };
};

// ── Check: Link Text Quality ─────────────────────────────────────────
// WCAG 2.4.4 — Level A
const checkLinkText = (fields: SitecoreField[]): {
  result: AccessibilityCheckResult;
  issues: AccessibilityIssue[];
} => {
  const issues: AccessibilityIssue[] = [];
  const LINK_KEYWORDS = ["link", "cta", "button", "anchor", "action", "linktext", "link text"];
  const GENERIC_LINK_PHRASES = [
    "click here", "click", "here", "read more", "learn more",
    "more", "this link", "link", "go", "view more", "see more",
    "find out more", "more info", "more information"
  ];

  const linkFields = fields.filter(f =>
    LINK_KEYWORDS.some(kw => f.name.toLowerCase().replace(/\s/g, "").includes(kw.replace(/\s/g, "")))
  );

  linkFields.forEach(f => {
    const val = f.value.toLowerCase().trim();
    if (GENERIC_LINK_PHRASES.includes(val)) {
      issues.push({
        severity: "medium",
        category: "Link Text",
        description: `Link text "${f.value}" in field "${f.name}" is not descriptive`,
        suggestion: `Replace "${f.value}" in "${f.name}" with descriptive text that explains where the link goes, e.g. "Download the 2024 Annual Report" instead of "Click here".`,
        fieldName: f.name
      });
    }
  });

  const status: "pass" | "fail" | "na" =
    linkFields.length === 0 ? "na" :
    issues.length > 0 ? "fail" : "pass";

  return {
    result: {
      id: "link-text",
      label: "Link / CTA Text",
      description: linkFields.length === 0
        ? "No link fields detected"
        : issues.length === 0
          ? `${linkFields.length} link field(s) — all descriptive`
          : `${issues.length} generic link text issue(s) found`,
      status,
      wcagLevel: "A",
      wcagCriterion: "2.4.4",
      suggestion: issues.length > 0
        ? `${issues.length} link(s) use generic text — see suggestions below`
        : null
    },
    issues
  };
};

// ── Check: Heading Structure ─────────────────────────────────────────
// WCAG 1.3.1, 2.4.6 — Level A / AA
const checkHeadings = (fields: SitecoreField[]): {
  result: AccessibilityCheckResult;
  issues: AccessibilityIssue[];
} => {
  const issues: AccessibilityIssue[] = [];
  const HEADING_KEYWORDS = ["title", "heading", "headline", "h1", "h2", "header"];

  const headingFields = fields.filter(f =>
    HEADING_KEYWORDS.some(kw => f.name.toLowerCase().includes(kw))
  );

  const populatedHeadings = headingFields.filter(f => f.value.trim().length > 0);
  const emptyHeadings = headingFields.filter(f => f.value.trim().length === 0);

  emptyHeadings.forEach(f => {
    issues.push({
      severity: "medium",
      category: "Headings",
      description: `Heading field "${f.name}" is empty`,
      suggestion: `Fill in the "${f.name}" field — empty headings confuse screen readers and break page structure.`,
      fieldName: f.name
    });
  });

  if (headingFields.length === 0) {
    issues.push({
      severity: "low",
      category: "Headings",
      description: "No heading fields detected on this page",
      suggestion: "Ensure your component templates include clearly named heading fields so content structure can be validated."
    });
  }

  const status: "pass" | "fail" | "warning" | "na" =
    headingFields.length === 0 ? "na" :
    emptyHeadings.length > 0 ? "fail" :
    populatedHeadings.length > 0 ? "pass" : "warning";

  return {
    result: {
      id: "headings",
      label: "Heading Structure",
      description: headingFields.length === 0
        ? "No heading fields detected"
        : `${populatedHeadings.length} of ${headingFields.length} heading field(s) populated`,
      status,
      wcagLevel: "AA",
      wcagCriterion: "2.4.6",
      suggestion: issues.length > 0
        ? `${issues.length} heading issue(s) found`
        : null
    },
    issues
  };
};

// ── Check: Reading Level ─────────────────────────────────────────────
// WCAG 3.1.5 — Level AAA (but still very useful to show)
const checkReadingLevel = (fields: SitecoreField[]): {
  result: AccessibilityCheckResult;
  issues: AccessibilityIssue[];
  grade: number;
  label: string;
  wordCount: number;
} => {
  const issues: AccessibilityIssue[] = [];
  const TEXT_KEYWORDS = ["text", "body", "content", "description", "summary", "paragraph", "copy", "introduction"];

  const allText = fields
    .filter(f => TEXT_KEYWORDS.some(kw => f.name.toLowerCase().includes(kw)))
    .map(f => stripHtml(f.value))
    .join(" ");

  const wordCount = countWords(allText);
  const { grade, label } = calculateReadingLevel(allText);

  let status: "pass" | "fail" | "warning" | "na" = "na";

  if (wordCount < 10) {
    status = "na";
  } else if (grade > 12) {
    status = "fail";
    issues.push({
      severity: "medium",
      category: "Reading Level",
      description: `Reading level is Grade ${grade} (${label}) — recommended is Grade 9 or lower`,
      suggestion: "Simplify sentences by using shorter words and breaking long sentences into two. Aim for a Grade 8–9 reading level for general audiences."
    });
  } else if (grade > 9) {
    status = "warning";
    issues.push({
      severity: "low",
      category: "Reading Level",
      description: `Reading level is Grade ${grade} (${label}) — slightly above the recommended Grade 9`,
      suggestion: "Consider simplifying some longer sentences and replacing complex words with simpler alternatives."
    });
  } else {
    status = "pass";
  }

  if (wordCount > 0 && wordCount < 300) {
    issues.push({
      severity: "low",
      category: "Content Length",
      description: `Page has only ${wordCount} words — both SEO and accessibility benefit from more content`,
      suggestion: "Consider adding more descriptive content to improve both search rankings and accessibility for screen reader users."
    });
  }

  return {
    result: {
      id: "reading-level",
      label: "Reading Level",
      description: wordCount < 10
        ? "Not enough text content to analyse"
        : `Grade ${grade} — ${label} (${wordCount} words)`,
      status,
      wcagLevel: "AAA",
      wcagCriterion: "3.1.5",
      suggestion: issues.length > 0 ? issues[0].suggestion : null
    },
    issues,
    grade,
    label,
    wordCount
  };
};

// ── Check: Meta Description for Accessibility ────────────────────────
// Not strictly WCAG but best practice — affects how screen readers
// announce pages in search results
const checkMetaDescription = (fields: SitecoreField[]): {
  result: AccessibilityCheckResult;
  issues: AccessibilityIssue[];
} => {
  const issues: AccessibilityIssue[] = [];
  const descField = fields.find(f =>
    f.name.toLowerCase().includes("metadescription") ||
    f.name.toLowerCase().includes("meta description") ||
    f.name.toLowerCase() === "description"
  );

  let status: "pass" | "fail" | "warning" = "pass";

  if (!descField || descField.value.trim().length === 0) {
    status = "fail";
    issues.push({
      severity: "high",
      category: "Meta Description",
      description: "Meta description is missing",
      suggestion: "Add a meta description between 150–160 characters. Screen readers and search engines use this to describe the page to users."
    });
  }

  return {
    result: {
      id: "meta-description",
      label: "Meta Description",
      description: descField?.value.trim()
        ? `${descField.value.length} characters`
        : "Not set",
      status,
      wcagLevel: "AA",
      wcagCriterion: "2.4.2",
      suggestion: issues.length > 0 ? issues[0].suggestion : null
    },
    issues
  };
};

// ── Score Calculator ─────────────────────────────────────────────────
// Each check has a weight. Passed = full weight, warning = half, fail/na = 0
const WEIGHTS: Record<string, number> = {
  "alt-text": 25,
  "page-title": 20,
  "language": 10,
  "link-text": 15,
  "headings": 15,
  "reading-level": 10,
  "meta-description": 5,
};

const calculateAccessibilityScore = (checks: AccessibilityCheckResult[]): number => {
  let earned = 0;
  let total = 0;

  checks.forEach(check => {
    const weight = WEIGHTS[check.id] ?? 10;
    if (check.status === "na") return; // skip — not applicable
    total += weight;
    if (check.status === "pass") earned += weight;
    else if (check.status === "warning") earned += weight * 0.5;
    // fail = 0
  });

  if (total === 0) return 0;
  return Math.round((earned / total) * 100);
};

// ── Main Export: Run All Checks ──────────────────────────────────────
export const runAccessibilityChecks = (
  fields: { name: string; value: string }[]
): AccessibilityResult => {
  const altTextCheck = checkImageAltText(fields);
  const titleCheck = checkPageTitle(fields);
  const languageCheck = checkLanguageField(fields);
  const linkTextCheck = checkLinkText(fields);
  const headingCheck = checkHeadings(fields);
  const readingCheck = checkReadingLevel(fields);
  const metaDescCheck = checkMetaDescription(fields);

  const checks: AccessibilityCheckResult[] = [
    altTextCheck.result,
    titleCheck.result,
    languageCheck.result,
    linkTextCheck.result,
    headingCheck.result,
    readingCheck.result,
    metaDescCheck.result,
  ];

  const allIssues: AccessibilityIssue[] = [
    ...altTextCheck.issues,
    ...titleCheck.issues,
    ...languageCheck.issues,
    ...linkTextCheck.issues,
    ...headingCheck.issues,
    ...readingCheck.issues,
    ...metaDescCheck.issues,
  ];

  // Sort issues: high first, then medium, then low
  allIssues.sort((a, b) => {
    const order = { high: 0, medium: 1, low: 2 };
    return order[a.severity] - order[b.severity];
  });

  const score = calculateAccessibilityScore(checks);
  const passCount = checks.filter(c => c.status === "pass").length;
  const failCount = checks.filter(c => c.status === "fail").length;
  const warningCount = checks.filter(c => c.status === "warning").length;

  return {
    score,
    checks,
    issues: allIssues,
    readingGradeLevel: readingCheck.grade,
    readingLevelLabel: readingCheck.label,
    wordCount: readingCheck.wordCount,
    passCount,
    failCount,
    warningCount,
  };
};

// ── Combined Score Helper ────────────────────────────────────────────
export const calculateCombinedScore = (
  seoScore: number,
  accessibilityScore: number
): import("./types").CombinedScore => {
  const combined = Math.round((seoScore + accessibilityScore) / 2);

  let label = "Needs Work";
  let color = "#f97316"; // orange

  if (combined >= 80) {
    label = "Good";
    color = "#22c55e"; // green
  } else if (combined < 50) {
    label = "Poor";
    color = "#ef4444"; // red
  }

  return {
    seoScore,
    accessibilityScore,
    combinedScore: combined,
    combinedLabel: label,
    combinedColor: color,
  };
};
```

---

## Components to Build

### `src/components/seo-helper/CombinedScore.tsx`

Props:
```typescript
interface CombinedScoreProps {
  seoScore: number | null;
  accessibilityScore: number | null;
}
```

Shows three score circles side by side:
- SEO Score
- Accessibility Score
- Combined Score (larger, prominent)

Score circle color: green if 80+, orange if 50–79, red if below 50.
Show "Analysing..." placeholder if scores are null.
This component sits at the very top of the panel below the header.

---

### `src/components/seo-helper/accessibility/AccessibilityScore.tsx`

Props:
```typescript
interface AccessibilityScoreProps {
  result: AccessibilityResult;
}
```

Shows:
- Large score circle: X/100 with color coding
- Three stat badges in a row: "X Passed ✅", "X Failed ❌", "X Warnings ⚠️"
- Word count: "X words on this page"
- Reading level: "Reading Level: Grade X — Label"

---

### `src/components/seo-helper/accessibility/AccessibilityChecklist.tsx`

Props:
```typescript
interface AccessibilityChecklistProps {
  checks: AccessibilityCheckResult[];
}
```

Renders each check as a row:
- Status icon: ✅ green (pass), ❌ red (fail), ⚠️ orange (warning), — grey (na)
- Check label in bold
- Description in smaller grey text below
- WCAG level badge on the right: "A", "AA", "AAA" — styled as a small pill
  - Level A: red pill (must fix)
  - Level AA: orange pill (should fix)
  - Level AAA: blue pill (nice to have)
- WCAG criterion number in tiny text: "1.1.1"

Group the checks under two headers:
- "Level A — Required" (wcagLevel === "A")
- "Level AA / AAA — Recommended" (wcagLevel === "AA" or "AAA")

---

### `src/components/seo-helper/accessibility/AccessibilitySuggestions.tsx`

Props:
```typescript
interface AccessibilitySuggestionsProps {
  issues: AccessibilityIssue[];
}
```

Groups issues by severity:
- "🔴 High Priority" — high severity issues
- "🟠 Medium Priority" — medium severity issues
- "🟡 Low Priority" — low severity issues

Each issue shows:
- Category as a small badge (e.g. "Alt Text", "Link Text")
- Description text
- Suggestion in italic below — this is the actionable fix
- Optional field name if available: "Field: Banner Image Alt"

If no issues: show a green banner "✅ No accessibility issues found!"

---

### `src/components/seo-helper/accessibility/WCAGSummary.tsx`

Props:
```typescript
interface WCAGSummaryProps {
  checks: AccessibilityCheckResult[];
}
```

Shows a compact 3-column summary:

```
Level A        Level AA       Level AAA
2/3 passed     1/2 passed     1/1 passed
🔴 1 failed    🟠 1 warning   ✅ Passed
```

Each column is colour-coded by overall status:
- All passed: green
- Any failed: red
- Only warnings: orange

---

## Changes to `app/seo-helper-extension/page.tsx`

Add these state variables:

```typescript
const [accessibilityResult, setAccessibilityResult] = useState<AccessibilityResult | null>(null);
const [rawFields, setRawFields] = useState<{ name: string; value: string }[]>([]);
```

In `fetchAllPageFields()` — after getting the fields array, also store them in `rawFields` state:
```typescript
setRawFields(fields);
```

In `handleAnalyse()` — after fetching fields, run the accessibility engine synchronously (no async needed — it is pure logic):
```typescript
import { runAccessibilityChecks } from "@/src/components/seo-helper/accessibility/accessibilityEngine";

const accessResult = runAccessibilityChecks(fields);
setAccessibilityResult(accessResult);
```

Also run accessibility automatically when `rawFields` updates (so it shows even before AI suggestions load):
```typescript
useEffect(() => {
  if (rawFields.length > 0) {
    const result = runAccessibilityChecks(rawFields);
    setAccessibilityResult(result);
  }
}, [rawFields]);
```

Reset `accessibilityResult` to null when page changes (in the pages.context subscription alongside the existing resets).

---

## Updated Panel Layout

The panel renders sections in this exact order:

```
1. Header (page name + refresh button)
2. CombinedScore — shows SEO + Accessibility + Combined
3. ── SEO Section ──
   CurrentSEOStatus
   SEO Checklist
4. ── Accessibility Section ──
   AccessibilityScore
   AccessibilityChecklist
   WCAGSummary
5. [✨ Analyse with AI] button
6. ── AI Results (shown after analysis) ──
   AISuggestions (SEO)
   AccessibilitySuggestions (issues from engine)
   KeywordAnalysis
7. [✅ Apply All to Sitecore] button
```

The Accessibility section (step 4) appears as soon as `accessibilityResult` is not null — which happens automatically when fields are fetched, BEFORE the AI call completes. So the author sees accessibility results instantly while AI suggestions are still loading.

---

## Styling Rules

- All components have `'use client'` at the top
- No external UI libraries — plain inline styles only
- Primary color: `#eb1f1f`
- Score colors: green `#22c55e`, orange `#f97316`, red `#ef4444`
- WCAG level pill colors:
  - Level A: background `#fee2e2`, text `#991b1b`
  - Level AA: background `#ffedd5`, text `#9a3412`
  - Level AAA: background `#dbeafe`, text `#1e40af`
- Issue severity colors:
  - High: `#ef4444`
  - Medium: `#f97316`
  - Low: `#eab308`
- Panel section headers use a thin `#f0f0f0` divider line with bold label

---

## Rules you must follow

1. Zero new API calls — all logic is pure TypeScript in `accessibilityEngine.ts`
2. Zero new npm packages
3. Do NOT change any existing SEO functionality
4. Do NOT change how fields are fetched from Sitecore
5. `'use client'` at the top of every component file
6. No localStorage or sessionStorage
7. Accessibility results must appear BEFORE AI suggestions (they are instant, AI takes time)
8. Reset `accessibilityResult` to null on page change alongside other resets
9. Run `npm run build` after building and fix ALL TypeScript and ESLint errors before finishing