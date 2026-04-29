# SEO Helper Panel — Complete Technical Documentation

> **Sitecore Marketplace App** | Pages Context Panel Extension  
> AI-powered SEO analysis (Groq / Llama 3.1) + Pure TypeScript WCAG Accessibility Checker  
> Built with Next.js 15 App Router, Sitecore Marketplace SDK, and the XM Cloud Authoring GraphQL API

---

## Table of Contents

1. [What Is the SEO Helper?](#1-what-is-the-seo-helper)
2. [Business Value — Why This Exists](#2-business-value--why-this-exists)
3. [High-Level Architecture](#3-high-level-architecture)
4. [Technology Stack](#4-technology-stack)
5. [Project Structure — Every File Explained](#5-project-structure--every-file-explained)
6. [How Data Flows from Sitecore to the Panel](#6-how-data-flows-from-sitecore-to-the-panel)
7. [The AI Engine — Groq + Llama 3.1](#7-the-ai-engine--groq--llama-31)
8. [Accessibility Checker — Pure TypeScript WCAG Engine](#8-accessibility-checker--pure-typescript-wcag-engine)
9. [Scoring System — Three Scores Explained](#9-scoring-system--three-scores-explained)
10. [UI Layout — Every Section and Button](#10-ui-layout--every-section-and-button)
11. [Component Deep Dive](#11-component-deep-dive)
12. [TypeScript Interfaces and Types](#12-typescript-interfaces-and-types)
13. [GraphQL Queries and Mutations](#13-graphql-queries-and-mutations)
14. [Apply Back to Sitecore — How Mutations Work](#14-apply-back-to-sitecore--how-mutations-work)
15. [State Management](#15-state-management)
16. [Page Navigation and Subscription](#16-page-navigation-and-subscription)
17. [Error Handling](#17-error-handling)
18. [Environment Variables](#18-environment-variables)
19. [Sitecore App Studio Configuration](#19-sitecore-app-studio-configuration)
20. [Technical Rules and Gotchas](#20-technical-rules-and-gotchas)

---

## 1. What Is the SEO Helper?

The SEO Helper is a **Pages Context Panel** — a persistent sidebar that lives inside the Sitecore XM Cloud Page Builder. It is NOT a popup or modal; it stays open in the left panel while the content author edits a page.

When a content author opens any page in Page Builder, the panel:

1. **Automatically detects** the current page (item ID, path, language, display name) using the Sitecore Marketplace SDK
2. **Reads the current SEO metadata** (MetaTitle, MetaDescription, MetaKeywords) from the Sitecore item via GraphQL and displays it immediately
3. **Runs a local SEO checklist** — rule-based checks (no AI needed) that grade the existing metadata
4. On clicking **"Analyse with AI"**, it:
   - Fetches **all text fields** from the page item **and all of its component datasources** via GraphQL
   - Sends the cleaned text to a **server-side API route** that calls **Groq's Llama 3.1 8B** model
   - Returns AI-generated SEO suggestions: optimised meta title, meta description, keywords, a content quality score, and improvement suggestions
5. **Runs accessibility checks** automatically — 7 pure TypeScript WCAG checks that analyse the raw Sitecore fields (no browser DOM needed)
6. Displays **editable AI suggestions** that the author can tweak before applying
7. On clicking **Apply**, writes the SEO fields back to the Sitecore item via a GraphQL mutation
8. **Auto-refreshes** the Current SEO Status to confirm the update

The entire panel re-initialises when the author navigates to a different page.

---

## 2. Business Value — Why This Exists

### The Problem
Content authors in Sitecore typically have no visibility into SEO quality while editing. They:
- Don't know if their meta title is too long or too short
- Don't have keyword research tools inside the CMS
- Can't check accessibility compliance without leaving the editor
- Need to switch between the CMS and external SEO tools

### The Solution
The SEO Helper gives authors **real-time SEO and accessibility feedback inside the editor itself**:

- **Zero context switching** — everything is in the sidebar while they edit
- **AI-powered suggestions** — not generic advice, but suggestions generated from the actual page content
- **One-click apply** — suggestions are written directly back to Sitecore, no copy-pasting
- **WCAG compliance checking** — accessibility issues are caught at authoring time, not in QA
- **Dual scoring** — both SEO and accessibility scores with a combined health metric

### Who Uses It
- **Content Authors** — primary users. They see scores, get suggestions, click Apply.
- **SEO Specialists** — can review the AI suggestions and keyword analysis
- **Accessibility Teams** — can check WCAG compliance before publish

---

## 3. High-Level Architecture

```
┌──────────────────────────────────────────────────────┐
│              Sitecore XM Cloud Page Builder           │
│                                                      │
│  ┌─────────────────────┐  ┌───────────────────────┐  │
│  │   Page Being Edited  │  │  SEO Helper Panel     │  │
│  │                      │  │  (iframe)             │  │
│  │                      │  │                       │  │
│  │                      │  │  pages.context ──────►│──┤──► Detects current page
│  │                      │  │                       │  │
│  │                      │  │  GraphQL READ ───────►│──┤──► Fetches SEO fields
│  │                      │  │                       │  │
│  │                      │  │  "Analyse with AI" ──►│──┤──► Fetches ALL fields
│  │                      │  │         │             │  │    (page + datasources)
│  │                      │  │         ▼             │  │
│  │                      │  │  Accessibility Engine │  │◄── Pure TS WCAG checks
│  │                      │  │         │             │  │    (runs client-side)
│  └─────────────────────┘  │         ▼             │  │
│                            │  POST /api/generate-  │  │
│                            │  seo ────────────────►│──┤──► Next.js API Route
│                            │         │             │  │         │
│                            │         ▼             │  │         ▼
│                            │  Display suggestions  │  │    Groq API
│                            │         │             │  │    (Llama 3.1 8B)
│                            │         ▼             │  │
│                            │  "Apply" button ─────►│──┤──► GraphQL MUTATION
│                            │                       │  │    (writes back to item)
│                            └───────────────────────┘  │
└──────────────────────────────────────────────────────┘
```

### Key Architectural Decisions

1. **Panel runs inside an iframe** in Page Builder. Communication with Sitecore happens exclusively through the Marketplace SDK's `postMessage` bridge — never via direct HTTP calls from the client.

2. **GraphQL calls are proxied through the SDK.** You call `client.mutate("xmc.authoring.graphql", ...)`. The SDK handles authentication, CORS, and routing. You never need an auth token in your code.

3. **AI calls go through a server-side API route** (`/api/generate-seo`). The Groq API key is a server-only environment variable (`GROQ_API_KEY`), never exposed to the browser.

4. **Accessibility checks are pure TypeScript** — they run entirely in the browser against the raw Sitecore field data. No DOM parsing, no headless browser, no external service. This makes them instant and free.

---

## 4. Technology Stack

| Technology | Version | Purpose |
|---|---|---|
| **Next.js** | 15.5.14 | App Router framework. Hosts the panel UI and the API route |
| **React** | 19.1.1 | UI rendering. All components are client components (`'use client'`) |
| **TypeScript** | 5.9.2 | Type safety across all files |
| **@sitecore-marketplace-sdk/client** | ^0.2.0 | SDK for communicating with Sitecore Page Builder |
| **@sitecore-marketplace-sdk/xmc** | ^0.2.0 | XM Cloud module — enables `xmc.authoring.graphql` |
| **groq-sdk** | ^1.1.2 | Server-side Groq API client for AI suggestions |
| **Groq / Llama 3.1 8B Instant** | — | AI model for generating SEO metadata |

### What We Don't Use
- No external UI library (no Material UI, no Tailwind) — plain inline CSS styles
- No state management library (no Redux, no Zustand) — React `useState` and `useCallback` only
- No browser storage — no localStorage, sessionStorage, or cookies
- No database — everything reads/writes directly to Sitecore items

---

## 5. Project Structure — Every File Explained

```
src/
├── app/
│   ├── seo-helper-extension/
│   │   └── page.tsx                     ← Main panel component (orchestrator)
│   └── api/
│       └── generate-seo/
│           └── route.ts                 ← Server-side Groq API route
│
├── components/
│   └── seo-helper/
│       ├── types.ts                     ← Core TypeScript interfaces
│       ├── CharacterCounter.tsx         ← Reusable character count badge
│       ├── CurrentSEOStatus.tsx         ← Displays existing SEO fields + checklist
│       ├── AISuggestions.tsx            ← Editable AI suggestions + Apply buttons
│       ├── KeywordAnalysis.tsx          ← Keyword presence analysis
│       ├── CombinedScore.tsx            ← Three-circle score display (SEO + A11y + Combined)
│       └── accessibility/
│           ├── types.ts                 ← Accessibility-specific interfaces
│           ├── accessibilityEngine.ts   ← Pure TypeScript WCAG check engine (7 checks)
│           ├── AccessibilityScore.tsx   ← Score circle + stat badges
│           ├── AccessibilityChecklist.tsx← WCAG checks grouped by level (A / AA / AAA)
│           ├── AccessibilitySuggestions.tsx ← Issues grouped by severity
│           └── WCAGSummary.tsx          ← Compact 3-column level summary
│
└── utils/
    └── hooks/
        └── useMarketplaceClient.ts      ← SDK initialisation hook (shared across all extensions)
```

### What Each File Does

#### `page.tsx` — The Orchestrator (503 lines)
This is the brain of the application. It:
- Initialises the SDK connection via `useMarketplaceClient()`
- Runs two SDK queries on mount: `application.context` and `pages.context`
- Subscribes to page navigation events
- Contains all core functions: `fetchCurrentSEO()`, `fetchAllPageFields()`, `handleAnalyse()`, `applyToSitecore()`
- Manages ALL state (16+ state variables)
- Renders child components conditionally based on state
- Contains a debug log collector (intended for removal before production)

#### `route.ts` — The AI Gateway (88 lines)
A Next.js API route that:
- Receives page content from the client via POST
- Validates the input
- Constructs a detailed prompt for the AI model
- Calls Groq's Llama 3.1 8B Instant model
- Parses the JSON response
- Returns structured SEO suggestions
- Handles errors: 429 rate limits, JSON parse failures, generic errors

#### `types.ts` — Core Types (36 lines)
Defines `CurrentSEO`, `AISuggestions`, `PageContext`, `ApplyStatus`, and the `calculateLocalSEOScore` function.

#### `accessibilityEngine.ts` — The WCAG Engine (400 lines)
The most complex file. Contains:
- 7 independent WCAG check functions
- Flesch-Kincaid readability calculator
- Weighted score calculator
- Combined score calculator
- All checks run against raw Sitecore field data (no DOM needed)

---

## 6. How Data Flows from Sitecore to the Panel

### Step 1: SDK Initialisation

When the panel loads inside Page Builder, the `useMarketplaceClient()` hook initialises the SDK:

```typescript
const config = {
  target: window.parent,  // Parent = Page Builder window
  modules: [XMC],         // Enable XM Cloud module
};
client = await ClientSDK.init(config);
```

The SDK uses `window.parent` because the panel runs inside an iframe. The `XMC` module registers the `xmc.authoring.graphql` operation.

### Step 2: Get Application Context

```typescript
const res = await client.query('application.context');
const contextId = res.data?.resourceAccess?.[0]?.context?.live;
```

This returns the `sitecoreContextId` — a required parameter for every GraphQL call. It identifies which Sitecore environment to query. We use `.live` (not `.preview`) because we're interacting with the authoring API.

### Step 3: Get Page Context

```typescript
const res = await client.query('pages.context');
// Returns: { pageInfo: { id, language, displayName, route, path, presentationDetails } }
```

This tells us which page the author is currently viewing. The key properties:
- `id` — The Sitecore item GUID (used for mutations)
- `path` — Full Sitecore path like `/sitecore/content/site/Home/About` (used for queries)
- `language` — Content language (`en`, `de`, etc.)
- `presentationDetails` — JSON string containing all the renderings and their datasource paths

### Step 4: Fetch Current SEO Fields

Uses GraphQL to read the item's fields by **path** (not by itemId — see Section 20 for why):

```graphql
query GetSEOFields($path: String!, $language: String!) {
  item(where: { path: $path, language: $language, database: "master" }) {
    fields(ownFields: false, excludeStandardFields: true) {
      nodes { name value }
    }
  }
}
```

The response is an array of `{ name, value }` objects. We search through them using configurable field name arrays:

```typescript
const META_TITLE_FIELDS = ['MetaTitle', 'Browser Title', 'BrowserTitle', 'Meta Title', 'SeoTitle', 'Title Tag'];
const META_DESCRIPTION_FIELDS = ['MetaDescription', 'Meta Description', 'SeoDescription', 'Description'];
const META_KEYWORDS_FIELDS = ['MetaKeywords', 'Meta Keywords', 'Keywords', 'SeoKeywords'];
```

The first matching field name wins. This makes the panel work across different Sitecore templates that may name their SEO fields differently.

### Step 5: Fetch ALL Page Fields (for AI Analysis)

This is the most sophisticated data-fetching step. When the user clicks "Analyse with AI", we need ALL text content from the page — not just the page item itself, but also all component datasources.

#### 5a. Parse Presentation Details

The `presentationDetails` from the pages context is a JSON string that describes the page layout. It contains an array of renderings, each with a `dataSource` property:

```typescript
const pd = JSON.parse(presentationDetails);
const renderings = pd.devices?.[0]?.renderings ?? [];
datasourcePaths = renderings
  .map(r => r.dataSource)
  .filter(ds => ds && typeof ds === 'string' && ds.length > 0)
  .map(ds => {
    if (ds.startsWith('local:')) {
      // Convert local datasource to full path
      // "local:/Data/Text 1" → "/sitecore/.../Home/YK-Test/Data/Text 1"
      return pagePath + ds.replace('local:', '');
    }
    return ds;
  });
```

Datasources can be:
- **local** — `local:/Data/Text 1` — relative to the page item. We prepend the page path.
- **absolute** — `/sitecore/content/.../shared-item` — used as-is.

#### 5b. Build a Batched GraphQL Query

Instead of making N separate GraphQL calls (one per datasource), we build a single query with **aliases**:

```graphql
query GetAllContent {
  page: item(where: { path: "/sitecore/.../Home/About", language: "en", database: "master" }) {
    name
    fields(ownFields: false, excludeStandardFields: true) { nodes { name value } }
  }
  ds0: item(where: { path: "/sitecore/.../Home/About/Data/Text 1", language: "en", database: "master" }) {
    name
    fields(ownFields: false, excludeStandardFields: true) { nodes { name value } }
  }
  ds1: item(where: { path: "/sitecore/.../Home/About/Data/Hero", language: "en", database: "master" }) {
    name
    fields(ownFields: false, excludeStandardFields: true) { nodes { name value } }
  }
}
```

This returns all items in a single network round-trip.

#### 5c. Filter and Clean Fields

Not all fields contain useful text. We exclude:
- Image fields, background colours, CTAs, navigation filters
- Empty fields
- Fields that look like GUIDs or JSON blobs
- Fields with fewer than 5 characters after stripping HTML

HTML is stripped using regex:

```typescript
const stripHtml = (html: string): string => {
  return html
    .replace(/<[^>]*>/g, ' ')      // Remove all HTML tags
    .replace(/&nbsp;/g, ' ')       // Replace HTML entities
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')          // Collapse whitespace
    .trim();
};
```

The result is a single string of all readable text content from the page and all its components.

#### 5d. Store Raw Fields for Accessibility

Before filtering for text, the raw field array is stored in state:

```typescript
setRawFields(allFields);
```

This triggers the accessibility engine via a `useEffect`:

```typescript
useEffect(() => {
  if (rawFields.length > 0) {
    const result = runAccessibilityChecks(rawFields);
    setAccessibilityResult(result);
  }
}, [rawFields]);
```

---

## 7. The AI Engine — Groq + Llama 3.1

### Why Groq?

- **Free tier** — no credit card required
- **Fast inference** — Groq's custom LPU hardware delivers sub-second responses
- **Good model quality** — Llama 3.1 8B Instant is fast and capable enough for SEO analysis
- **Simple SDK** — the `groq-sdk` npm package mirrors OpenAI's API structure

### The API Route (`/api/generate-seo`)

File: `src/app/api/generate-seo/route.ts`

This is a **Next.js API route** — it runs on the server, never in the browser. The Groq API key is a server-only environment variable.

#### The Prompt

The prompt is carefully crafted to get structured JSON output:

```
You are an expert SEO specialist. Analyse the following webpage content
and generate optimised SEO metadata.

PAGE DETAILS:
Page Name: {pageName}
Existing Meta Title: {metaTitle}
Existing Meta Description: {metaDescription}
Existing Meta Keywords: {metaKeywords}

PAGE CONTENT:
{first 3000 characters of cleaned text}

Rules:
- metaTitle must be between 50 and 60 characters
- metaDescription must be between 150 and 160 characters
- keywords must be specific to actual page content
- seoScore is 0–100 based on content quality
- suggestions must be specific to this page
- Return ONLY the JSON object, nothing else
```

Key design decisions:
- **Content is truncated to 3000 characters** — keeps the request fast and within token limits
- **Existing metadata is included** — the AI can see what's already set and improve on it
- **JSON-only response is enforced** — "Respond ONLY with a raw JSON object. No markdown. No code fences."
- **Character limits are specified** — 50–60 for title, 150–160 for description (industry standard SEO ranges)

#### The Response

The AI returns:

```json
{
  "metaTitle": "Compelling Keyword-Rich Title Between 50 and 60 Chars",
  "metaDescription": "A persuasive meta description that includes the primary keyword and is strictly between 150 and 160 characters long for optimal search engine display.",
  "keywords": ["keyword1", "keyword2", "keyword3", "keyword4", "keyword5"],
  "primaryKeyword": "most important keyword phrase",
  "seoScore": 75,
  "suggestions": [
    "Specific improvement suggestion 1",
    "Specific improvement suggestion 2",
    "Specific improvement suggestion 3"
  ]
}
```

#### Response Cleaning

Even with explicit instructions, LLMs sometimes wrap output in markdown code fences. We clean this:

```typescript
const cleanJson = responseText
  .replace(/```json/g, "")
  .replace(/```/g, "")
  .trim();
const seoData = JSON.parse(cleanJson);
```

---

## 8. Accessibility Checker — Pure TypeScript WCAG Engine

The accessibility checker runs **entirely client-side** with zero external dependencies. It analyses raw Sitecore field data (name/value pairs) against WCAG 2.1 guidelines.

### Why Not Use a DOM-Based Tool?

Traditional accessibility tools (axe, pa11y, Lighthouse) need a rendered DOM. But our panel:
- Runs inside an iframe — it can't access the page's DOM
- Receives data via GraphQL — we have field-level data, not HTML
- Needs to be instant — no page rendering or headless browser

So we built a **field-level accessibility engine** that infers WCAG compliance from Sitecore field names and values.

### The 7 WCAG Checks

Each check function receives the full array of `{ name, value }` fields and returns a `result` (pass/fail/warning/na) plus an array of `issues` with suggestions.

#### Check 1: Image Alt Text — WCAG 1.1.1 (Level A)
**Weight: 25%** (highest — images without alt text are the #1 accessibility violation)

How it works:
- Scans for fields with image-related names (`image`, `photo`, `banner`, `hero`, `thumbnail`, `icon`, `logo`)
- Scans for fields with alt-text names (`alt`, `imagealt`, `alttext`)
- Checks for: empty alt fields, filenames used as alt text (e.g., `banner.jpg`), alt text over 125 characters
- Cross-references image fields with alt fields to detect missing alt text

```typescript
const filenamePattern = /\.(jpg|jpeg|png|gif|webp|svg|bmp)/i;
const filenameAlt = altFields.filter(f => filenamePattern.test(f.value));
```

#### Check 2: Page Title — WCAG 2.4.2 (Level A)
**Weight: 20%**

- Looks for fields named `title`, `browser title`, `page title`, `metatitle`, `pagetitle`
- Fails if the field is empty or not found
- Warns if the title is shorter than 10 characters

#### Check 3: Language of Page — WCAG 3.1.1 (Level A)
**Weight: 10%**

- Looks for fields named `language`, `lang`, `locale`
- Warns if no language field is detected (note: Sitecore handles language at the item version level, so this field may not always be present)

#### Check 4: Link / CTA Text — WCAG 2.4.4 (Level A)
**Weight: 15%**

- Scans for fields with link-related names (`link`, `cta`, `button`, `anchor`, `action`, `linktext`)
- Checks values against a list of generic phrases: `click here`, `read more`, `learn more`, `more`, `this link`, `go`, `view more`, `see more`, `find out more`, `more info`
- Fails if any link text matches a generic phrase

```typescript
const GENERIC_LINK_PHRASES = [
  "click here", "click", "here", "read more", "learn more",
  "more", "this link", "link", "go", "view more", "see more",
  "find out more", "more info", "more information"
];
```

#### Check 5: Heading Structure — WCAG 2.4.6 (Level AA)
**Weight: 15%**

- Scans for fields named `title`, `heading`, `headline`, `h1`, `h2`, `header`
- Fails if any heading field is empty
- Warns if no heading fields are detected at all

#### Check 6: Reading Level — WCAG 3.1.5 (Level AAA)
**Weight: 10%**

Uses the **Flesch-Kincaid Grade Level** formula:

$$Grade = 0.39 \times \frac{words}{sentences} + 11.8 \times \frac{syllables}{words} - 15.59$$

- Collects text from fields named `text`, `body`, `content`, `description`, `summary`, `paragraph`, `copy`, `introduction`
- Syllable counting uses an English approximation algorithm
- Fails if grade level exceeds 12 (Very Difficult)
- Warns if grade level exceeds 9 (Difficult)
- Passes if grade 9 or below (suitable for general audiences)
- Also flags if total word count is below 300

**Reading level labels:**
| Grade | Label |
|---|---|
| 0–5 | Very Easy |
| 5–7 | Easy |
| 7–9 | Moderate |
| 9–12 | Difficult |
| 12+ | Very Difficult |

#### Check 7: Meta Description — WCAG 2.4.2 (Level AA)
**Weight: 5%**

- Looks for fields named `metadescription`, `meta description`, or `description`
- Fails if empty or not found
- Screen readers and search engines both use this to describe the page

### Score Calculation

Each check has a weight. The score is calculated as:

$$Score = \frac{\sum (weight \times status\_multiplier)}{\sum weight\_of\_applicable\_checks} \times 100$$

Where:
- `pass` = 1.0 (full weight)
- `warning` = 0.5 (half weight)
- `fail` = 0.0 (zero weight)
- `na` = excluded from calculation entirely

```typescript
const WEIGHTS = {
  "alt-text": 25,
  "page-title": 20,
  "link-text": 15,
  "headings": 15,
  "language": 10,
  "reading-level": 10,
  "meta-description": 5,
};
```

---

## 9. Scoring System — Three Scores Explained

The panel shows up to three scores:

### 1. Local SEO Score (Current Score)
Calculated client-side, no AI needed. Based purely on whether the existing Sitecore fields meet basic SEO requirements:

```typescript
let score = 0;
if (seo.metaTitle.length > 0) score += 20;          // Title exists
if (seo.metaTitle.length >= 50 && seo.metaTitle.length <= 60) score += 20;  // Title length OK
if (seo.metaDescription.length > 0) score += 20;    // Description exists
if (seo.metaDescription.length >= 150 && seo.metaDescription.length <= 160) score += 20; // Desc length OK
if (seo.metaKeywords.length > 0) score += 20;       // Keywords exist
// Total: 0, 20, 40, 60, 80, or 100
```

### 2. AI SEO Score
Returned by the Groq AI model. A 0–100 score based on:
- Content quality and relevance
- Keyword density and placement
- Content completeness and structure
- Overall SEO readiness

### 3. Accessibility Score
Calculated by the pure TypeScript WCAG engine. Weighted across 7 checks (see Section 8).

### Combined Score
Simple average of SEO and Accessibility:

$$Combined = \frac{SEO + Accessibility}{2}$$

With labels:
- **80+** → "Good" (green)
- **50–79** → "Needs Work" (orange)
- **< 50** → "Poor" (red)

### Score Display

All three scores are shown in the `CombinedScorePanel` component as coloured circles at the top of the panel:

```
   [SEO]    [Combined]    [A11y]
    44         56          68
   /100       /100        /100
```

The Combined circle is slightly larger. Colours: green (80+), orange (50–79), red (< 50).

---

## 10. UI Layout — Every Section and Button

The panel is a vertical layout, max-width 320px. Here's every section in order:

### 1. Toast Notification (conditional)
- Green for success: "SEO fields updated successfully!" — auto-dismisses after 3 seconds
- Red for error: "Failed to update. Please try again." — stays until user dismisses with ✕
- Sticky to the top of the panel

### 2. Combined Score Panel (conditional)
- Shows only when `pageItemId` is available
- Three score circles: SEO, Combined, Accessibility
- Circles show "..." placeholder when a score hasn't been calculated yet

### 3. Header
- **Title:** "🔍 SEO Helper"
- **Page Name:** Current page's `displayName` in small grey text
- **Refresh Button (↻):** Top-right. Re-fetches SEO data and clears AI suggestions

### 4. "Waiting for page context..." Message
- Shows only when `pageItemId` is null (panel loaded but no page detected yet)

### 5. Current SEO Status Section
- **Meta Title:** Value with character count badge (green 50–60, orange ±10, red otherwise). "Not set" in grey italic if empty.
- **Meta Description:** Same pattern but green 150–160
- **Meta Keywords:** Plain text display
- **Current Score:** Badge showing the local SEO score (e.g., "60/100")
- **SEO Checklist:** Five items with ✅/❌ icons:
  - Meta title exists
  - Meta title is 50–60 characters
  - Meta description exists
  - Meta description is 150–160 characters
  - Meta keywords exist

### 6. Analyse Button
- Full-width button: **"✨ Analyse with AI"**
- Background: `#eb1f1f` (Sitecore red), white text, bold
- Disabled and greyed when no `pageItemId` or analysis is in progress
- During analysis: shows **"⏳ Analysing your page content..."**

### 7. Analyse Error (conditional)
- Yellow/orange box with the error message
- **"Try Again"** button to re-trigger analysis

### 8. AI Suggestions Section (appears after successful analysis)
Contains:
- **AI Score Circle:** 48px circle with colour-coded score
- **Suggested Meta Title:** Editable `<input>` pre-filled with AI suggestion, live character counter, **"Apply Title"** button
- **Suggested Meta Description:** Editable `<textarea>` (3 rows), live character counter, **"Apply Description"** button
- **Suggested Keywords:** Tag chips with ✕ to remove, **"Apply Keywords"** button
- **Improvement Suggestions:** Read-only bullet list from AI
- **"✅ Apply All to Sitecore"** button: Full-width, applies all three fields at once

#### Apply Button Behaviour
Each Apply button tracks its own loading state independently:
- Clicking "Apply Title" only shows "Saving..." on that button
- Other buttons remain enabled but disabled (greyed) to prevent concurrent mutations
- Uses a `savingField` state: `'title' | 'description' | 'keywords' | 'all' | null`

### 9. Keyword Analysis Section (appears after analysis)
- **Primary Keyword:** Highlighted in a yellow box
- **All Keywords:** Read-only tag chips
- **Keyword Presence Checks:**
  - ✅/❌ Primary keyword in title
  - ✅/❌ Primary keyword in description

### 10. Accessibility Suggestions (conditional, appears after analysis)
- Only shows if there are accessibility issues
- Issues grouped by severity:
  - 🔴 **High Priority** — red background
  - 🟠 **Medium Priority** — orange background
  - 🟡 **Low Priority** — yellow background
- Each issue shows: category badge, field name (if applicable), description, and actionable suggestion

### 11. Accessibility Section (appears after data fetch)
- **Accessibility Score Circle:** 52px with score and colour
- **Stat Badges:** "X Passed ✅", "X Failed ❌", "X Warnings ⚠️"
- **Reading Level:** Grade number and label (if enough content)
- **WCAG Checklist:** Every check listed with status icon, label, description, WCAG level pill (A/AA/AAA), and criterion number. Grouped into "Level A — Required" and "Level AA/AAA — Recommended"
- **WCAG Summary:** Compact 3-column summary showing pass/fail/warning counts per WCAG level

### 12. Debug Logs (development only)
- Collapsible section at the bottom
- Shows timestamped log entries for all SDK and GraphQL operations
- **Copy Logs** button — copies all logs to clipboard
- **Clear** button — resets the log buffer
- Marked with `// DEBUG LOG — remove before PROD` comments throughout the code

---

## 11. Component Deep Dive

### `CharacterCounter.tsx`

A tiny reusable component that shows character counts with colour coding:

```
52 / 50–60 chars     ← green (in range)
45 / 50–60 chars     ← orange (within 10 of range)
30 / 50–60 chars     ← red (far outside range)
```

**Props:** `count: number, min: number, max: number`

The colour logic:
- **Green** — `count >= min && count <= max`
- **Orange** — within 10 characters of the range boundary
- **Red** — everything else

### `CurrentSEOStatus.tsx`

Displays the current state of SEO fields as read from Sitecore. Shows three field rows (title, description, keywords), each with an inline character counter. Below the fields: a local score badge and a 5-item SEO checklist.

**Props:** `currentSEO: CurrentSEO | null, isLoading: boolean, localScore: number`

### `AISuggestions.tsx`

The most interactive component. Contains:
- Internal state for edited values (`editedTitle`, `editedDescription`, `editedKeywords`)
- A `useEffect` that syncs internal state when new `suggestions` arrive
- Per-button loading state via `savingField`
- Keyword tag removal via `removeKeyword(index)`
- Four apply handlers routed through `handleApply(field)`

**Props:**
```typescript
interface AISuggestionsProps {
  suggestions: AISuggestionsType;
  onApplyTitle: (value: string) => Promise<void>;
  onApplyDescription: (value: string) => Promise<void>;
  onApplyKeywords: (keywords: string[]) => Promise<void>;
  onApplyAll: (title: string, desc: string, keywords: string[]) => Promise<void>;
  applyStatus: ApplyStatus;
}
```

The per-button loading pattern:

```typescript
const [savingField, setSavingField] = useState<'title' | 'description' | 'keywords' | 'all' | null>(null);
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
```

This ensures that when "Apply Title" is clicked, only that button shows "Saving..." while the others are disabled but still show their normal labels.

### `KeywordAnalysis.tsx`

Performs two simple checks:
1. Does the primary keyword appear (case-insensitive) in the edited title?
2. Does the primary keyword appear in the edited description?

Both checks run against the **edited** values (not the original AI suggestions), so they update live as the author types.

**Props:** `suggestions: AISuggestions, editedTitle: string, editedDescription: string`

### `CombinedScore.tsx`

Renders three `ScoreCircle` sub-components. The centre circle (Combined) is slightly larger (56px vs 44px). Calls `calculateCombinedScore()` from the accessibility engine to compute the average.

### Accessibility Components

| Component | Purpose |
|---|---|
| `AccessibilityScore.tsx` | Score circle + word count + reading level + pass/fail/warning badges |
| `AccessibilityChecklist.tsx` | Lists all 7 checks with status icons, descriptions, WCAG level pills, and criterion numbers. Grouped by Level A (Required) and Level AA/AAA (Recommended) |
| `AccessibilitySuggestions.tsx` | Shows actionable fix suggestions grouped by severity (high/medium/low). Each issue card shows category, field name, description, and fix suggestion |
| `WCAGSummary.tsx` | Three compact columns showing pass/total counts for Level A, AA, and AAA with colour-coded status |

---

## 12. TypeScript Interfaces and Types

### Core Types (`components/seo-helper/types.ts`)

```typescript
// Represents the current SEO fields read from Sitecore
export interface CurrentSEO {
  metaTitle: string;
  metaDescription: string;
  metaKeywords: string;
}

// Represents the AI-generated SEO suggestions
export interface AISuggestions {
  metaTitle: string;        // AI-suggested title (50–60 chars)
  metaDescription: string;  // AI-suggested description (150–160 chars)
  keywords: string[];       // 5 relevant keywords
  primaryKeyword: string;   // The most important keyword
  seoScore: number;         // 0–100 content quality score
  suggestions: string[];    // Actionable improvement suggestions
}

// Used for page context tracking (not actively used in current code)
export interface PageContext {
  pageItemId: string;
  pagePath: string;
  pageLanguage: string;
  pageName: string;
}

// State machine for apply operations
export type ApplyStatus = "idle" | "loading" | "success" | "error";
```

### Accessibility Types (`components/seo-helper/accessibility/types.ts`)

```typescript
export type WCAGLevel = "A" | "AA" | "AAA";
export type CheckStatus = "pass" | "fail" | "warning" | "na";
export type IssueSeverity = "high" | "medium" | "low";

// Result of a single WCAG check
export interface AccessibilityCheckResult {
  id: string;              // e.g., "alt-text", "page-title"
  label: string;           // e.g., "Image Alt Text"
  description: string;     // Human-readable status description
  status: CheckStatus;     // pass / fail / warning / na
  wcagLevel: WCAGLevel;    // A / AA / AAA
  wcagCriterion: string;   // e.g., "1.1.1", "2.4.2"
  suggestion: string | null; // Fix suggestion, null if passing
}

// A specific issue found during checking
export interface AccessibilityIssue {
  severity: IssueSeverity;   // high / medium / low
  category: string;          // e.g., "Alt Text", "Page Title"
  description: string;       // What's wrong
  suggestion: string;        // How to fix it
  fieldName?: string;        // Which Sitecore field has the issue
}

// Complete accessibility analysis result
export interface AccessibilityResult {
  score: number;             // 0–100 weighted score
  checks: AccessibilityCheckResult[];  // All 7 check results
  issues: AccessibilityIssue[];        // All issues found, sorted by severity
  readingGradeLevel: number; // Flesch-Kincaid grade
  readingLevelLabel: string; // "Easy", "Moderate", "Difficult", etc.
  wordCount: number;         // Total words in text fields
  passCount: number;         // Number of passing checks
  failCount: number;         // Number of failing checks
  warningCount: number;      // Number of warning checks
}

// Combined SEO + Accessibility score
export interface CombinedScore {
  seoScore: number;
  accessibilityScore: number;
  combinedScore: number;     // Average of both
  combinedLabel: string;     // "Good", "Needs Work", "Poor"
  combinedColor: string;     // Green, orange, or red hex code
}
```

---

## 13. GraphQL Queries and Mutations

All GraphQL operations go through the SDK:

```typescript
const response = await client.mutate('xmc.authoring.graphql', {
  params: {
    query: { sitecoreContextId },  // Required: identifies the Sitecore environment
    body: graphqlQuery,            // The GraphQL query/mutation object
  },
});
```

Despite the method being called `mutate`, it handles both queries and mutations. The SDK routes them to the XM Cloud Authoring GraphQL endpoint.

### Query 1: Fetch Current SEO Fields

```graphql
query GetSEOFields($path: String!, $language: String!) {
  item(where: { path: $path, language: $language, database: "master" }) {
    fields(ownFields: false, excludeStandardFields: true) {
      nodes { name value }
    }
  }
}
```

- Uses `path` (String) not `itemId` — see Section 20 for the technical reason
- `ownFields: false` — includes inherited fields
- `excludeStandardFields: true` — skips Sitecore system fields

### Query 2: Fetch All Content (Batched with Aliases)

Dynamically generated. Example for a page with 2 datasources:

```graphql
query GetAllContent {
  page: item(where: { path: "/sitecore/.../Home/About", language: "en", database: "master" }) {
    name
    fields(ownFields: false, excludeStandardFields: true) { nodes { name value } }
  }
  ds0: item(where: { path: "/sitecore/.../Home/About/Data/Text 1", language: "en", database: "master" }) {
    name
    fields(ownFields: false, excludeStandardFields: true) { nodes { name value } }
  }
  ds1: item(where: { path: "/sitecore/.../Home/About/Data/Hero", language: "en", database: "master" }) {
    name
    fields(ownFields: false, excludeStandardFields: true) { nodes { name value } }
  }
}
```

### Mutation: Update SEO Fields

```graphql
mutation UpdateSEOFields {
  updateItem(input: {
    itemId: "7c50c7cc-598b-40f0-8d3c-6ae5a59774d2",
    language: "en",
    fields: [
      { name: "MetaTitle", value: "New optimised title here" },
      { name: "MetaDescription", value: "New description here" },
      { name: "MetaKeywords", value: "keyword1, keyword2, keyword3" }
    ]
  }) {
    item { itemId name }
  }
}
```

**Important:** Field values are inlined directly into the mutation string rather than using GraphQL variables. This is because the XM Cloud schema does not expose the `ItemFieldInput` type for variable binding — attempting to use `$fields: [ItemFieldInput!]!` results in a "type not found" error.

The field values are properly escaped:

```typescript
const fieldsList = fields
  .map(f => `{ name: "${f.name.replace(/"/g, '\\"')}", value: "${f.value
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n')}" }`)
  .join(', ');
```

---

## 14. Apply Back to Sitecore — How Mutations Work

### Apply Field Name Mapping

The field names used when writing back to Sitecore are configured at the top of the apply section:

```typescript
const APPLY_META_TITLE_FIELD = 'MetaTitle';
const APPLY_META_DESCRIPTION_FIELD = 'MetaDescription';
const APPLY_META_KEYWORDS_FIELD = 'MetaKeywords';
```

These must match the exact field names on your Sitecore content template. They are case-sensitive.

### Apply Handlers

There are four apply operations:

```typescript
// Apply just the title
handleApplyTitle(value) → applyToSitecore([{ name: 'MetaTitle', value }])

// Apply just the description
handleApplyDescription(value) → applyToSitecore([{ name: 'MetaDescription', value }])

// Apply just the keywords (joined with comma-space)
handleApplyKeywords(keywords) → applyToSitecore([{ name: 'MetaKeywords', value: keywords.join(', ') }])

// Apply all three at once
handleApplyAll(title, desc, keywords) → applyToSitecore([
  { name: 'MetaTitle', value: title },
  { name: 'MetaDescription', value: desc },
  { name: 'MetaKeywords', value: keywords.join(', ') },
])
```

### Post-Apply Flow

After a successful mutation:
1. `fetchCurrentSEO()` is called to re-read the updated fields from Sitecore
2. `applyStatus` is set to `'success'`
3. A green toast message appears: "SEO fields updated successfully!"
4. After 3 seconds, the toast auto-dismisses and `applyStatus` resets to `'idle'`

On failure:
1. `applyStatus` is set to `'error'`
2. A red toast message appears: "Failed to update. Please try again."
3. The toast stays until the user dismisses it (the ✕ button)
4. AI suggestions remain visible so the user can retry

---

## 15. State Management

All state lives in the main `page.tsx` component. There is no global state, no context providers, no state management library.

### State Variables

| Variable | Type | Purpose |
|---|---|---|
| `pageItemId` | `string \| null` | Current page's Sitecore item GUID |
| `pageName` | `string` | Current page's display name |
| `currentSEO` | `CurrentSEO \| null` | MetaTitle, MetaDescription, MetaKeywords from Sitecore |
| `isSEOLoading` | `boolean` | True while fetching current SEO fields |
| `aiSuggestions` | `AISuggestions \| null` | AI-generated suggestions (null until "Analyse" is clicked) |
| `isAnalysing` | `boolean` | True while AI analysis is in progress |
| `analyseError` | `string \| null` | Error message from analysis (null when no error) |
| `applyStatus` | `ApplyStatus` | `'idle' \| 'loading' \| 'success' \| 'error'` |
| `toastMessage` | `string \| null` | Current toast text |
| `toastType` | `'success' \| 'error'` | Toast colour |
| `editedTitle` | `string` | Edited title (for keyword presence check sync) |
| `editedDescription` | `string` | Edited description (for keyword presence check sync) |
| `accessibilityResult` | `AccessibilityResult \| null` | Full accessibility analysis result |
| `rawFields` | `{ name, value }[]` | Raw field data (triggers accessibility check via useEffect) |
| `debugLogs` | `string[]` | Development-only debug log entries |
| `showLogs` | `boolean` | Whether debug panel is expanded |
| `logsCopied` | `boolean` | Briefly true after copying logs |

### The `clientRef` Pattern

The SDK client is stored in both state (via `useMarketplaceClient`) and a ref:

```typescript
const clientRef = useRef(client);
useEffect(() => { clientRef.current = client; }, [client]);
```

This is necessary because the `pages.context` subscription callback fires asynchronously when the author navigates. Using a ref ensures the callback always has access to the latest client instance without needing to re-register the subscription.

---

## 16. Page Navigation and Subscription

The panel subscribes to page changes using:

```typescript
client.query('pages.context', {
  subscribe: true,
  onSuccess: (pagesContext) => {
    // Called whenever the author navigates to a different page
    setPageItemId(pagesContext?.pageInfo?.id ?? null);
    setPageName(pagesContext?.pageInfo?.displayName ?? '');
    // Reset all analysis state for the new page
    setAiSuggestions(null);
    setCurrentSEO(null);
    setAnalyseError(null);
    setAccessibilityResult(null);
    setRawFields([]);
    // Re-fetch SEO for the new page
    // ...
  },
});
```

When a page change is detected:
1. All previous analysis data is cleared (suggestions, accessibility, errors)
2. The new page's SEO fields are fetched automatically
3. The author must click "Analyse with AI" again for the new page

---

## 17. Error Handling

### SDK Errors
- `isLoading` → "Loading..." message
- `error` from `useMarketplaceClient` → "Failed to connect to Sitecore." in red
- `!isInitialized` → "Waiting for Sitecore..."

### Analysis Errors
- Empty text content (400) → Orange warning: "No text content found on this page."
- Rate limit (429) → "Rate limit reached (free tier: 15 requests/minute). Please wait a moment."
- Server error (500) → Red error + "Try Again" button
- JSON parse failure → "Failed to parse AI response. Please try again."

### Apply Errors
- GraphQL mutation failure → Red toast: "Failed to update. Please try again."
- Toast stays visible until dismissed

### Defensive Patterns
- All GraphQL responses use optional chaining and nullish coalescing: `data?.item?.fields?.nodes ?? []`
- Datasource paths that return null (item doesn't exist) are silently skipped
- The `finally` block ensures `setSavingField(null)` runs even on errors

---

## 18. Environment Variables

### `.env.local` (local development)

```env
GROQ_API_KEY=gsk_your_groq_api_key_here
```

### Rules
- `GROQ_API_KEY` is used **only** in `src/app/api/generate-seo/route.ts` — a server-side API route
- Never prefixed with `NEXT_PUBLIC_` — that would expose it to the browser
- Never imported or referenced in any client component
- For production (Vercel): add via **Settings → Environment Variables**

### How to Get a Groq API Key
1. Go to [console.groq.com](https://console.groq.com)
2. Sign up (free tier available)
3. Navigate to **API Keys**
4. Create a new key
5. Copy and add to `.env.local`

---

## 19. Sitecore App Studio Configuration

This panel is registered as an extension point in the existing Sitecore Marketplace app.

### Steps

1. **Sitecore Cloud Portal** → **App Studio** → Select your existing app
2. Go to **Extension Points** → **Add**
3. Configure:

| Setting | Value |
|---|---|
| Extension Point Type | Pages Context Panel |
| Route URL | `/seo-helper-extension` |
| Display Name | SEO Helper |

4. Go to **API Access** → Enable **XM Cloud APIs**
   - Without this, all `client.mutate("xmc.authoring.graphql", ...)` calls fail silently
5. **Save** and **reinstall** the app in the organisation

---

## 20. Technical Rules and Gotchas

### 1. Use `path` for Queries, `itemId` for Mutations
The XM Cloud Authoring GraphQL schema expects `path` as a `String` type in `item(where: ...)` queries. Using `itemId` causes a type mismatch error because the schema expects a different type format. However, `updateItem` mutations use `itemId` as a plain string GUID.

### 2. Inline Field Values in Mutations
The XM Cloud schema does **not** expose an `ItemFieldInput` type. Using `$fields: [ItemFieldInput!]!` as a variable type causes "type not found" errors. Instead, field values must be inlined directly in the mutation string with proper escaping.

### 3. This Is a Context Panel, Not a Custom Field
- **Do NOT** use `client.getValue()` or `client.setValue()` — those are Custom Field extension APIs
- **Do NOT** call `client.closeApp()` — this panel is persistent, not a modal
- Use `client.query()` and `client.mutate()` only

### 4. Use `.live` for sitecoreContextId
```typescript
const contextId = res.data?.resourceAccess?.[0]?.context?.live;
// NOT .preview — that's for the delivery API
```

### 5. All Components Must Be Client Components
Every `.tsx` file in the SEO Helper must have `'use client'` at the top. The panel runs entirely in the browser inside an iframe.

### 6. Reset State on Page Change
When the author navigates to a new page, **all analysis state must be cleared**: AI suggestions, accessibility results, errors, raw fields. Showing stale data from a previous page would be misleading.

### 7. Content Truncation
Page content is truncated to 3000 characters before sending to the AI model. This keeps requests fast and within token limits.

### 8. Field Name Mapping Is Configurable
Different Sitecore templates may name their SEO fields differently. Both the read mapping (arrays of possible field names) and write mapping (constants for mutation field names) are configurable at the top of their respective code sections.

### 9. No External UI Library
All styling uses plain inline CSS objects (`React.CSSProperties`). No Tailwind, no Material UI, no CSS modules. This keeps the bundle small and avoids dependency conflicts with the host Page Builder.

### 10. `--legacy-peer-deps` for All Installs
The existing repo has peer dependency constraints from the Sitecore SDK packages. All `npm install` commands must use `--legacy-peer-deps`.

### 11. Debug Logs Are for Development Only
All debug log entries are marked with `// DEBUG LOG — remove before PROD`. The debug log UI block is marked with `// ======== DEBUG LOGS ... START/END ========` comments. These should be removed before production deployment.
