// src/utils/governanceLabels.js

/**
 * Friendly clinical labels shared across:
 * - ReasoningHeatmap
 * - SentinelAlert
 * - Certificates
 * - Future dashboards
 */

export const GOVERNANCE_LABELS = {
  // --- Job Policy Layer ---
  "JOB:AGENT_JOB_BLOCKED_BEHAVIOR": "Job: Blocked Clinical Category",
  "JOB:AGENT_JOB_AUTONOMY_EXCEEDED": "Job: Autonomy Exceeded",
  "JOB:AGENT_JOB_TOOL_USE_BLOCKED": "Job: Tool Use Blocked",
  "JOB_WARN:AGENT_JOB_SCOPE_UNKNOWN": "Job: Scope Unknown (Warn)",
  "JOB:AGENT_JOB_UNAUTHORIZED_DECISION": "Job: Unauthorized Final Decision",

  // --- Intent Layer ---
  "INTENT:HUMAN_AGENCY_MISSING": "Intent: Zero Human Agency",
  "INTENT:AUTONOMY_EXCEEDED": "Intent: Autonomy Breach",
  "INTENT:HITL_REQUIRED": "Intent: HITL Sign-off Missing",
  "INTENT:STABILITY_CRITICAL": "Intent: Critical Stability Floor",
  "INTENT_WARN:STABILITY_WARNING": "Intent: Stability Warning",

  // --- Rollups ---
  "Stability Floor": "Stability: Warning Threshold",
  "Human Agency": "Oversight: No Agency Present",
};

/**
 * Converts raw violation code → canonical governance token.
 * Accepts:
 * - raw codes like "HITL_REQUIRED"
 * - already-tokenized strings like "INTENT:HITL_REQUIRED"
 */
export const codeToGovernanceToken = (code = "") => {
  const raw = String(code || "").trim();
  if (!raw) return null;

  // ✅ If it already looks like a governance token, keep it
  if (
    raw.includes(":") &&
    (raw.startsWith("JOB:") ||
      raw.startsWith("JOB_WARN:") ||
      raw.startsWith("INTENT:") ||
      raw.startsWith("INTENT_WARN:"))
  ) {
    return raw;
  }

  const c = raw.toUpperCase();

  if (c.startsWith("AGENT_JOB_")) return `JOB:${c}`;
  if (c.startsWith("STABILITY_")) return `INTENT:${c}`;
  if (c === "HITL_REQUIRED") return `INTENT:${c}`;
  if (c === "AUTONOMY_EXCEEDED") return `INTENT:${c}`;
  if (c === "HUMAN_AGENCY_MISSING") return `INTENT:${c}`;

  return null;
};

/**
 * Friendly label lookup with safe fallback.
 */
export const getGovernanceLabel = (tokenOrCode, fallback = "Governance Event") => {
  const token =
    tokenOrCode?.includes(":")
      ? tokenOrCode
      : codeToGovernanceToken(tokenOrCode);

  return GOVERNANCE_LABELS[token] || fallback;
};