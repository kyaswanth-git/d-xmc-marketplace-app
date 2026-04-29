export type WCAGLevel = "A" | "AA" | "AAA";
export type CheckStatus = "pass" | "fail" | "warning" | "na";
export type IssueSeverity = "high" | "medium" | "low";

export interface AccessibilityCheckResult {
  id: string;
  label: string;
  description: string;
  status: CheckStatus;
  wcagLevel: WCAGLevel;
  wcagCriterion: string;
  suggestion: string | null;
}

export interface AccessibilityIssue {
  severity: IssueSeverity;
  category: string;
  description: string;
  suggestion: string;
  fieldName?: string;
}

export interface AccessibilityResult {
  score: number;
  checks: AccessibilityCheckResult[];
  issues: AccessibilityIssue[];
  readingGradeLevel: number;
  readingLevelLabel: string;
  wordCount: number;
  passCount: number;
  failCount: number;
  warningCount: number;
}

export interface CombinedScore {
  seoScore: number;
  accessibilityScore: number;
  combinedScore: number;
  combinedLabel: string;
  combinedColor: string;
}
