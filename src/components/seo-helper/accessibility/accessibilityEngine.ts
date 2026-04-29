import type { AccessibilityResult, AccessibilityCheckResult, AccessibilityIssue, CombinedScore } from "./types";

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
  let w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (w.length <= 3) return 1;
  w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "");
  w = w.replace(/^y/, "");
  const matches = w.match(/[aeiouy]{1,2}/g);
  return matches ? matches.length : 1;
};

// ── Flesch-Kincaid Grade Level ───────────────────────────────────────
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

// ── Check: Image Alt Text (WCAG 1.1.1 — Level A) ────────────────────
const checkImageAltText = (fields: SitecoreField[]): {
  result: AccessibilityCheckResult;
  issues: AccessibilityIssue[];
} => {
  const issues: AccessibilityIssue[] = [];
  const ALT_FIELD_KEYWORDS = ["alt", "imagealt", "image alt", "alttext", "alt text"];
  const IMAGE_FIELD_KEYWORDS = ["image", "photo", "picture", "banner", "hero", "thumbnail", "icon", "logo"];

  const imageFields = fields.filter(f =>
    IMAGE_FIELD_KEYWORDS.some(kw => f.name.toLowerCase().includes(kw))
  );
  const altFields = fields.filter(f =>
    ALT_FIELD_KEYWORDS.some(kw => f.name.toLowerCase().replace(/\s/g, "").includes(kw.replace(/\s/g, "")))
  );

  const missingAlt = imageFields.filter(imgField => {
    const baseName = imgField.name.toLowerCase().replace(/image|photo|picture|banner|hero/gi, "").trim();
    const hasAlt = altFields.some(a =>
      a.name.toLowerCase().includes(baseName) || a.value.trim().length > 0
    );
    return !hasAlt;
  });

  const emptyAlt = altFields.filter(f => f.value.trim().length === 0);
  const filenamePattern = /\.(jpg|jpeg|png|gif|webp|svg|bmp)/i;
  const filenameAlt = altFields.filter(f => filenamePattern.test(f.value));
  const tooLongAlt = altFields.filter(f => f.value.trim().length > 125);

  emptyAlt.forEach(f => {
    issues.push({
      severity: "high", category: "Alt Text",
      description: `Field "${f.name}" has empty alt text`,
      suggestion: `Add descriptive alt text to "${f.name}" that explains what the image shows. Keep it under 125 characters.`,
      fieldName: f.name
    });
  });
  filenameAlt.forEach(f => {
    issues.push({
      severity: "high", category: "Alt Text",
      description: `Field "${f.name}" appears to use a filename as alt text: "${f.value}"`,
      suggestion: `Replace the filename in "${f.name}" with a meaningful description of the image content.`,
      fieldName: f.name
    });
  });
  tooLongAlt.forEach(f => {
    issues.push({
      severity: "low", category: "Alt Text",
      description: `Alt text in "${f.name}" is ${f.value.length} characters — recommended maximum is 125`,
      suggestion: `Shorten the alt text in "${f.name}" to under 125 characters while keeping it descriptive.`,
      fieldName: f.name
    });
  });

  const totalImageRelated = imageFields.length + altFields.length;
  let status: AccessibilityCheckResult["status"] = "na";
  if (totalImageRelated === 0) status = "na";
  else if (emptyAlt.length > 0 || filenameAlt.length > 0 || missingAlt.length > 0) status = "fail";
  else if (tooLongAlt.length > 0) status = "warning";
  else status = "pass";

  return {
    result: {
      id: "alt-text", label: "Image Alt Text",
      description: altFields.length === 0 && imageFields.length === 0
        ? "No image fields detected"
        : `${altFields.filter(f => f.value.trim().length > 0 && !filenamePattern.test(f.value)).length} of ${altFields.length} alt fields populated correctly`,
      status, wcagLevel: "A", wcagCriterion: "1.1.1",
      suggestion: issues.length > 0 ? `Fix ${issues.length} alt text issue(s) — see suggestions below` : null
    },
    issues
  };
};

// ── Check: Page Title (WCAG 2.4.2 — Level A) ────────────────────────
const checkPageTitle = (fields: SitecoreField[]): {
  result: AccessibilityCheckResult;
  issues: AccessibilityIssue[];
} => {
  const issues: AccessibilityIssue[] = [];
  const TITLE_KEYWORDS = ["title", "browser title", "page title", "metatitle", "pagetitle"];
  const titleField = fields.find(f =>
    TITLE_KEYWORDS.some(kw => f.name.toLowerCase().replace(/\s/g, "") === kw.replace(/\s/g, ""))
  );

  let status: AccessibilityCheckResult["status"] = "pass";
  if (!titleField || titleField.value.trim().length === 0) {
    status = "fail";
    issues.push({ severity: "high", category: "Page Title", description: "Page title field is empty or not found", suggestion: "Add a descriptive page title that clearly identifies the page content. This is critical for screen reader users." });
  } else if (titleField.value.trim().length < 10) {
    status = "warning";
    issues.push({ severity: "medium", category: "Page Title", description: `Page title "${titleField.value}" is very short (${titleField.value.length} chars)`, suggestion: "Make the page title more descriptive — aim for at least 20 characters that clearly describe the page." });
  }

  return {
    result: {
      id: "page-title", label: "Page Title",
      description: titleField?.value.trim() ? `"${titleField.value.substring(0, 40)}${titleField.value.length > 40 ? "..." : ""}"` : "Not set",
      status, wcagLevel: "A", wcagCriterion: "2.4.2",
      suggestion: issues.length > 0 ? issues[0].suggestion : null
    },
    issues
  };
};

// ── Check: Language of Page (WCAG 3.1.1 — Level A) ──────────────────
const checkLanguageField = (fields: SitecoreField[]): {
  result: AccessibilityCheckResult;
  issues: AccessibilityIssue[];
} => {
  const issues: AccessibilityIssue[] = [];
  const LANG_KEYWORDS = ["language", "lang", "locale"];
  const langField = fields.find(f => LANG_KEYWORDS.some(kw => f.name.toLowerCase().includes(kw)));
  const status: AccessibilityCheckResult["status"] = langField ? "pass" : "warning";

  if (!langField) {
    issues.push({ severity: "medium", category: "Language", description: "No explicit language field detected on this page item", suggestion: "Ensure the page language is correctly set in Sitecore item properties so assistive technologies can identify the content language." });
  }

  return {
    result: {
      id: "language", label: "Page Language",
      description: langField ? "Language field found" : "No language field detected",
      status, wcagLevel: "A", wcagCriterion: "3.1.1",
      suggestion: issues.length > 0 ? issues[0].suggestion : null
    },
    issues
  };
};

// ── Check: Link Text Quality (WCAG 2.4.4 — Level A) ─────────────────
const checkLinkText = (fields: SitecoreField[]): {
  result: AccessibilityCheckResult;
  issues: AccessibilityIssue[];
} => {
  const issues: AccessibilityIssue[] = [];
  const LINK_KEYWORDS = ["link", "cta", "button", "anchor", "action", "linktext", "link text"];
  const GENERIC_LINK_PHRASES = ["click here", "click", "here", "read more", "learn more", "more", "this link", "link", "go", "view more", "see more", "find out more", "more info", "more information"];

  const linkFields = fields.filter(f =>
    LINK_KEYWORDS.some(kw => f.name.toLowerCase().replace(/\s/g, "").includes(kw.replace(/\s/g, "")))
  );

  linkFields.forEach(f => {
    const val = f.value.toLowerCase().trim();
    if (GENERIC_LINK_PHRASES.includes(val)) {
      issues.push({ severity: "medium", category: "Link Text", description: `Link text "${f.value}" in field "${f.name}" is not descriptive`, suggestion: `Replace "${f.value}" in "${f.name}" with descriptive text that explains where the link goes.`, fieldName: f.name });
    }
  });

  const status: AccessibilityCheckResult["status"] = linkFields.length === 0 ? "na" : issues.length > 0 ? "fail" : "pass";

  return {
    result: {
      id: "link-text", label: "Link / CTA Text",
      description: linkFields.length === 0 ? "No link fields detected" : issues.length === 0 ? `${linkFields.length} link field(s) — all descriptive` : `${issues.length} generic link text issue(s) found`,
      status, wcagLevel: "A", wcagCriterion: "2.4.4",
      suggestion: issues.length > 0 ? `${issues.length} link(s) use generic text — see suggestions below` : null
    },
    issues
  };
};

// ── Check: Heading Structure (WCAG 2.4.6 — Level AA) ────────────────
const checkHeadings = (fields: SitecoreField[]): {
  result: AccessibilityCheckResult;
  issues: AccessibilityIssue[];
} => {
  const issues: AccessibilityIssue[] = [];
  const HEADING_KEYWORDS = ["title", "heading", "headline", "h1", "h2", "header"];

  const headingFields = fields.filter(f => HEADING_KEYWORDS.some(kw => f.name.toLowerCase().includes(kw)));
  const populatedHeadings = headingFields.filter(f => f.value.trim().length > 0);
  const emptyHeadings = headingFields.filter(f => f.value.trim().length === 0);

  emptyHeadings.forEach(f => {
    issues.push({ severity: "medium", category: "Headings", description: `Heading field "${f.name}" is empty`, suggestion: `Fill in the "${f.name}" field — empty headings confuse screen readers and break page structure.`, fieldName: f.name });
  });
  if (headingFields.length === 0) {
    issues.push({ severity: "low", category: "Headings", description: "No heading fields detected on this page", suggestion: "Ensure your component templates include clearly named heading fields so content structure can be validated." });
  }

  const status: AccessibilityCheckResult["status"] = headingFields.length === 0 ? "na" : emptyHeadings.length > 0 ? "fail" : populatedHeadings.length > 0 ? "pass" : "warning";

  return {
    result: {
      id: "headings", label: "Heading Structure",
      description: headingFields.length === 0 ? "No heading fields detected" : `${populatedHeadings.length} of ${headingFields.length} heading field(s) populated`,
      status, wcagLevel: "AA", wcagCriterion: "2.4.6",
      suggestion: issues.length > 0 ? `${issues.length} heading issue(s) found` : null
    },
    issues
  };
};

// ── Check: Reading Level (WCAG 3.1.5 — Level AAA) ───────────────────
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

  let status: AccessibilityCheckResult["status"] = "na";
  if (wordCount < 10) {
    status = "na";
  } else if (grade > 12) {
    status = "fail";
    issues.push({ severity: "medium", category: "Reading Level", description: `Reading level is Grade ${grade} (${label}) — recommended is Grade 9 or lower`, suggestion: "Simplify sentences by using shorter words and breaking long sentences into two. Aim for a Grade 8–9 reading level for general audiences." });
  } else if (grade > 9) {
    status = "warning";
    issues.push({ severity: "low", category: "Reading Level", description: `Reading level is Grade ${grade} (${label}) — slightly above the recommended Grade 9`, suggestion: "Consider simplifying some longer sentences and replacing complex words with simpler alternatives." });
  } else {
    status = "pass";
  }

  if (wordCount > 0 && wordCount < 300) {
    issues.push({ severity: "low", category: "Content Length", description: `Page has only ${wordCount} words — both SEO and accessibility benefit from more content`, suggestion: "Consider adding more descriptive content to improve both search rankings and accessibility for screen reader users." });
  }

  return {
    result: {
      id: "reading-level", label: "Reading Level",
      description: wordCount < 10 ? "Not enough text content to analyse" : `Grade ${grade} — ${label} (${wordCount} words)`,
      status, wcagLevel: "AAA", wcagCriterion: "3.1.5",
      suggestion: issues.length > 0 ? issues[0].suggestion : null
    },
    issues, grade, label, wordCount
  };
};

// ── Check: Meta Description (WCAG 2.4.2 — Level AA) ─────────────────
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

  let status: AccessibilityCheckResult["status"] = "pass";
  if (!descField || descField.value.trim().length === 0) {
    status = "fail";
    issues.push({ severity: "high", category: "Meta Description", description: "Meta description is missing", suggestion: "Add a meta description between 150–160 characters. Screen readers and search engines use this to describe the page to users." });
  }

  return {
    result: {
      id: "meta-description", label: "Meta Description",
      description: descField?.value.trim() ? `${descField.value.length} characters` : "Not set",
      status, wcagLevel: "AA", wcagCriterion: "2.4.2",
      suggestion: issues.length > 0 ? issues[0].suggestion : null
    },
    issues
  };
};

// ── Score Calculator ─────────────────────────────────────────────────
const WEIGHTS: Record<string, number> = {
  "alt-text": 25, "page-title": 20, "language": 10,
  "link-text": 15, "headings": 15, "reading-level": 10, "meta-description": 5,
};

const calculateAccessibilityScore = (checks: AccessibilityCheckResult[]): number => {
  let earned = 0;
  let total = 0;
  checks.forEach(check => {
    const weight = WEIGHTS[check.id] ?? 10;
    if (check.status === "na") return;
    total += weight;
    if (check.status === "pass") earned += weight;
    else if (check.status === "warning") earned += weight * 0.5;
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
    altTextCheck.result, titleCheck.result, languageCheck.result,
    linkTextCheck.result, headingCheck.result, readingCheck.result, metaDescCheck.result,
  ];

  const allIssues: AccessibilityIssue[] = [
    ...altTextCheck.issues, ...titleCheck.issues, ...languageCheck.issues,
    ...linkTextCheck.issues, ...headingCheck.issues, ...readingCheck.issues, ...metaDescCheck.issues,
  ];
  allIssues.sort((a, b) => {
    const order = { high: 0, medium: 1, low: 2 };
    return order[a.severity] - order[b.severity];
  });

  const score = calculateAccessibilityScore(checks);

  return {
    score, checks, issues: allIssues,
    readingGradeLevel: readingCheck.grade, readingLevelLabel: readingCheck.label,
    wordCount: readingCheck.wordCount,
    passCount: checks.filter(c => c.status === "pass").length,
    failCount: checks.filter(c => c.status === "fail").length,
    warningCount: checks.filter(c => c.status === "warning").length,
  };
};

// ── Combined Score Helper ────────────────────────────────────────────
export const calculateCombinedScore = (
  seoScore: number,
  accessibilityScore: number
): CombinedScore => {
  const combined = Math.round((seoScore + accessibilityScore) / 2);
  let label = "Needs Work";
  let color = "#f97316";
  if (combined >= 80) { label = "Good"; color = "#22c55e"; }
  else if (combined < 50) { label = "Poor"; color = "#ef4444"; }
  return { seoScore, accessibilityScore, combinedScore: combined, combinedLabel: label, combinedColor: color };
};
