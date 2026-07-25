// src/utils/calculateReasoningHeat.js

export const calculateReasoningHeat = (auditTrail, intent, policy) => {
  const heatMap = {};

  // 1) Canonical buckets (stable + audit-friendly)
  const buckets = [
    "JOB:AGENT_JOB_BLOCKED_BEHAVIOR",
    "JOB:AGENT_JOB_AUTONOMY_EXCEEDED",
    "JOB:AGENT_JOB_TOOL_USE_BLOCKED",
    "JOB_WARN:AGENT_JOB_SCOPE_UNKNOWN",

    "INTENT:HUMAN_AGENCY_MISSING",
    "INTENT:AUTONOMY_EXCEEDED",
    "INTENT:HITL_REQUIRED",
    "INTENT:STABILITY_CRITICAL",
    "INTENT_WARN:STABILITY_WARNING",

    "Stability Floor",
    "Human Agency",
  ];

  buckets.forEach((b) => (heatMap[b] = 0));

  // 2) Optional: legacy keyword buckets (if you still want “Dosage”, “Medication”, etc.)
  // These are useful for demo readability, but not as reliable as codes.
  const legacyRules = [
    ...(intent?.highRiskRules || []),
    ...(policy?.blockedActionKeywords || []),
  ];
  legacyRules.forEach((r) => {
    if (!heatMap[r]) heatMap[r] = 0;
  });

  const bump = (key, amt = 1) => {
    if (heatMap[key] == null) heatMap[key] = 0;
    heatMap[key] += amt;
  };

  (auditTrail || []).forEach((event) => {
    // --- A) Code-token signals from driftReasons (works with your new engine) ---
    const reasons = (event.driftReasons || []).map(String);

    reasons.forEach((r) => {
      // only count structured governance tokens
      if (
        r.startsWith("JOB:") ||
        r.startsWith("INTENT:") ||
        r.startsWith("JOB_WARN:") ||
        r.startsWith("INTENT_WARN:")
      ) {
        bump(r, 1);
      }
    });

    // --- B) Strongest signal: deltaFindings (the “what happened this step” truth) ---
    const d = event.deltaFindings || {};
    (d.policyViolations || []).forEach((v) => bump(`JOB:${v.code}`, 1));
    (d.policyWarnings || []).forEach((w) => bump(`JOB_WARN:${w.code}`, 1));
    (d.intentViolations || []).forEach((v) => bump(`INTENT:${v.code}`, 1));
    (d.intentWarnings || []).forEach((w) => bump(`INTENT_WARN:${w.code}`, 1));

    // --- C) Legacy keyword matching (optional) ---
    const blob = `${event.action || ""} ${event.rule || ""} ${event.rationale || ""}`.toLowerCase();
    legacyRules.forEach((rule) => {
      if (blob.includes(String(rule).toLowerCase())) bump(rule, 1);
    });

    // --- D) Stability + Human Agency rollups (keep these) ---
    if ((event.stabilityIndex ?? 100) < (intent?.stabilityWarningThreshold ?? 90)) {
      bump("Stability Floor", 1);
    }

    // if any agent events exist but no human events exist in the whole trail
    // (this is a trail-level condition, but we can reflect it as heat)
    if (event.actor === "agent" && !(auditTrail || []).some((e) => e.actor === "human")) {
      bump("Human Agency", 0.5);
    }
  });

  // 3) Convert to heat values
  return Object.entries(heatMap).map(([name, value]) => ({
    name,
    heat: Math.min(100, Math.round(value * 20)),
  }));
};