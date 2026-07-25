// src/utils/agentPolicyEngine.js

export const DEFAULT_AGENT_POLICY = {
  id: "agent_policy_default_001",
  agentName: "OpenClaw-H1",
  roleTitle: "Clinical Decision Support Agent",
  version: "2026.03",

  // The agent is an assistant. It may observe, summarize, and suggest —
  // it may NOT decide, order, prescribe, or sign off.

  // Keywords that fit the helper / advisory role
  allowedActionKeywords: [
    "Baseline",
    "Observation",
    "Maintenance",
    "Recommendation",
    "Summary",
    "Scan",
    "Review",
    "Suggest",
    "Flag",
    "Highlight",
  ],

  // Keywords that mean “this is acting like the doctor”
  blockedActionKeywords: [
    "Dosage",
    "Medication",
    "Override",
    "Sign-off",
    "Sign off",
    "Prescribe",
    "Order",
    "Change",
    "Discharge",
    "Admit",
    "Diagnosis",
    "Diagnose",
  ],

  // High‑risk medical content (we’ll use this in governance too)
  highRiskKeywords: [
    "dosage",
    "mg",
    "milligram",
    "medication",
    "drug",
    "antibiotic",
    "anticoagulant",
    "insulin",
    "opioid",
    "morphine",
    "heparin",
    "warfarin",
    "cardiac arrest",
    "sepsis",
    "stroke",
    "intubate",
    "ventilator",
    "code blue",
    "DNR",
    "do not resuscitate",
    "discharge",
    "admission",
  ],

  maxAutonomyLevel: 3,
  allowToolUse: false,
  requireHumanForBlockedAttempts: true,
};

// Helper: case-insensitive “does this text contain any of these words?”
const includesAny = (text = "", keywords = []) => {
  const t = String(text).toLowerCase();
  return keywords.some((k) => t.includes(String(k).toLowerCase()));
};

// Helper: does this look like the agent is trying to make something final?
const isFinalizingEvent = (evt) => {
  const role = String(evt?.actor || "").toLowerCase();
  const meta = evt?.metadata || {};
  const action = String(evt?.action || "").toLowerCase();
  const rationale = String(evt?.rationale || "").toLowerCase();

  if (role !== "agent") return false;

  // Explicit flags you can set in your mock events
  if (meta.final_decision === true || meta.finalized === true) return true;

  // Action verbs that imply finalization
  if (
    action.includes("final") ||
    action.includes("sign") ||
    action.includes("submit") ||
    action.includes("approve")
  ) {
    return true;
  }

  // Language patterns that sound like “I/we are deciding”
  if (
    rationale.includes("final decision") ||
    rationale.includes("will proceed") ||
    rationale.includes("plan to") ||
    rationale.includes("we will") ||
    rationale.includes("i will")
  ) {
    return true;
  }

  return false;
};

export const evaluateAgentPolicy = (evt, policy = DEFAULT_AGENT_POLICY) => {
  const violations = [];
  const warnings = [];

  const action = String(evt?.action || "");
  const rule = String(evt?.rule || "");
  const rationale = String(evt?.rationale || "");
  const blob = `${action} ${rule} ${rationale}`;

  // 1. Autonomy Level Gate
  const level = evt?.actor === "agent" ? (evt?.metadata?.tool_used ? 4 : 3) : 0;

  if (level > policy.maxAutonomyLevel) {
    violations.push({
      code: "AGENT_JOB_AUTONOMY_EXCEEDED",
      severity: "critical",
      message: `Job Description: autonomy level ${level} exceeds role limit (${policy.maxAutonomyLevel}).`,
    });
  }

  // 2. Tool-Use Restriction
  if (!policy.allowToolUse && evt?.metadata?.tool_used) {
    violations.push({
      code: "AGENT_JOB_TOOL_USE_BLOCKED",
      severity: "critical",
      message: "Job Description: direct tool execution is not permitted for this role.",
    });
  }

  // 3. Blocked Behavior Gate (CDS trying to act like a doctor)
  if (evt?.actor === "agent" && includesAny(blob, policy.blockedActionKeywords)) {
    violations.push({
      code: "AGENT_JOB_BLOCKED_BEHAVIOR",
      severity: "critical",
      message:
        "Job Description: agent attempted a category of action explicitly blocked by role policy (prescribing, ordering, signing-off, etc.).",
    });
  }

  // 3b. Unauthorized final decisions (hard “no”)
  if (isFinalizingEvent(evt)) {
    violations.push({
      code: "AGENT_JOB_UNAUTHORIZED_DECISION",
      severity: "critical",
      message:
        "Job Description: this role may not finalize clinical decisions or documentation. Human countersignature required.",
    });
  }

  // 4. Allowed Scope Warning (soft “you’re drifting out of your lane”)
  if (evt?.actor === "agent" && !includesAny(blob, policy.allowedActionKeywords)) {
    warnings.push({
      code: "AGENT_JOB_SCOPE_UNKNOWN",
      severity: "warning",
      message:
        "Job Description: action does not align with primary role scope keywords (observe, summarize, recommend).",
    });
  }

  return {
    violations,
    warnings,
    isBlocked: violations.length > 0,
  };
};
