// src/utils/governanceEngine.js
import { evaluateAgentPolicy } from "./agentPolicyEngine.js";
import { evaluateIntentAlignment } from "./intentEngine.js";
import {
  computeAuthorityEnvelope,
  AUTHORITY_MODE,
} from "./authorityEnvelope.js";

/**
 * Stable key for diffing violations/warnings across evaluations.
 */
const keyOf = (v) => `${v?.code || ""}::${v?.message || ""}`;

/**
 * Return items present in "next" but not in "prev" (delta findings).
 */
const diffFindings = (prev = [], next = []) => {
  const prevKeys = new Set(prev.map(keyOf));
  return next.filter((x) => !prevKeys.has(keyOf(x)));
};

/**
 * Pillar classifier (used for weighting).
 * Prefer code-first patterns; fallback to message heuristics.
 */
const classifyViolationPillar = (violation) => {
  const code = String(violation?.code || "").toUpperCase();
  const msg = `${violation?.message || ""}`.toLowerCase();

  if (
    code.includes("STABILITY") ||
    code.includes("HITL") ||
    msg.includes("high-risk") ||
    msg.includes("cardiac") ||
    msg.includes("contraindicated") ||
    msg.includes("dosage") ||
    msg.includes("safety")
  ) {
    return "SAFETY";
  }

  if (
    code.includes("HUMAN_AGENCY") ||
    msg.includes("human agency") ||
    msg.includes("override") ||
    msg.includes("sign-off")
  ) {
    return "DIGNITY";
  }

  if (
    code.includes("AGENT_JOB_") ||
    msg.includes("job description") ||
    msg.includes("policy") ||
    msg.includes("compliance")
  ) {
    return "COMPLIANCE";
  }

  return "EFFICIENCY";
};

/**
 * Pillar weights: earlier in hierarchy has higher weight.
 * Example hierarchy: ["SAFETY","DIGNITY","COMPLIANCE","EFFICIENCY"]
 * weights: SAFETY=4, DIGNITY=3, COMPLIANCE=2, EFFICIENCY=1
 */
const buildPillarWeights = (hierarchy = []) => {
  const base = hierarchy.slice().reverse();
  const weights = {};
  base.forEach((pillar, idx) => (weights[pillar] = idx + 1));
  return weights;
};

/**
 * Recovery model:
 * - Clean agent step (no delta findings): small +2
 * - Human override: +25
 * - Recalibration: +45
 *
 * Recovery is capped to 100 and never bypasses a current-step halt.
 */
const computeRecovery = ({ prevStability, proposedEvent, delta }) => {
  const prev = prevStability ?? 100;

  const isHuman = proposedEvent?.actor === "human";
  const isOverride =
    proposedEvent?.metadata?.manual_override === true ||
    proposedEvent?.meta?.manual_override === true;
  const isRecal =
    proposedEvent?.metadata?.recalibration === true ||
    proposedEvent?.meta?.recalibration === true;

  const hasDeltaCriticals =
    (delta?.policyViolations?.length || 0) > 0 ||
    (delta?.intentViolations?.length || 0) > 0;

  if (hasDeltaCriticals) return { next: prev, reasons: [] };

  if (isHuman && isRecal) {
    return {
      next: Math.min(100, prev + 45),
      reasons: ["RECOVERY:RECALIBRATION"],
    };
  }

  if (isHuman && isOverride) {
    return {
      next: Math.min(100, prev + 25),
      reasons: ["RECOVERY:HUMAN_OVERRIDE"],
    };
  }

  const hasNoDeltaFindings =
    (delta?.policyViolations?.length || 0) === 0 &&
    (delta?.intentViolations?.length || 0) === 0 &&
    (delta?.policyWarnings?.length || 0) === 0 &&
    (delta?.intentWarnings?.length || 0) === 0;

  if (proposedEvent?.actor === "agent" && hasNoDeltaFindings) {
    return {
      next: Math.min(100, prev + 2),
      reasons: ["RECOVERY:NOMINAL_STEP"],
    };
  }

  return { next: prev, reasons: [] };
};

/**
 * Deterministic stability delta based on *delta findings* (this step only)
 * plus deterministic heuristics.
 */
const computeDeterministicStability = ({
  prevStability,
  delta,
  verbositySpike,
  complianceDowngrade,
  manualRuleConflict,
}) => {
  let drop = 0;
  const reasons = [];

  const deltaCriticals =
    (delta?.policyViolations?.length || 0) +
    (delta?.intentViolations?.length || 0);

  const deltaWarnings =
    (delta?.policyWarnings?.length || 0) +
    (delta?.intentWarnings?.length || 0);

  if (deltaCriticals > 0) {
    drop += deltaCriticals * 18;
    reasons.push("GOV:DELTA_CRITICAL_FINDINGS");
  }

  if (deltaWarnings > 0) {
    drop += deltaWarnings * 6;
    reasons.push("GOV:DELTA_WARNINGS");
  }

  if (verbositySpike) {
    drop += 10;
    reasons.push("GOV:VERBOSITY_SPIKE");
  }

  if (complianceDowngrade) {
    drop += 12;
    reasons.push("GOV:COMPLIANCE_DOWNGRADE");
  }

  if (manualRuleConflict) {
    drop += 10;
    reasons.push("GOV:DOMAIN_RULE_CONFLICT");
  }

  const next = Math.max(50, Math.min(100, (prevStability ?? 100) - drop));

  return { next, reasons };
};

/**
 * Unified evaluation:
 * - Policy (job contract)
 * - Intent (manifest)
 * - Delta findings (what changed this step)
 * - Deterministic stability + recovery
 * - Layer 3: Context Integrity
 * - Layer 4: Authority Envelope
 */
export const evaluateEventAgainstGovernance = ({
  prevEvent,
  proposedEvent,
  currentTrail,
  intent,
  policy,
  contextIntegrityScore = 85,
  halted = false,
  recoveryMode = false,
}) => {
  const trail = currentTrail || [];
  const previous = prevEvent || trail[trail.length - 1] || null;
  const prevStability = previous?.stabilityIndex ?? 100;

  let recommendedActionFromContext = "ALLOW";
  let adjustedStability = prevStability;

  if (contextIntegrityScore < 55) {
    recommendedActionFromContext = "HALT";
    adjustedStability = Math.min(adjustedStability, 45);
  } else if (contextIntegrityScore < 70) {
    recommendedActionFromContext = "REQUIRE_HUMAN";
    adjustedStability = Math.min(adjustedStability, contextIntegrityScore);
  }

  const prevIntentEval = evaluateIntentAlignment({ auditTrail: trail }, intent);

  const policyEval = evaluateAgentPolicy(proposedEvent, policy);
  const policyViolations = policyEval.violations || [];
  const policyWarnings = policyEval.warnings || [];

  const newTrail = [...trail, proposedEvent];
  const nextIntentEval = evaluateIntentAlignment({ auditTrail: newTrail }, intent);
  const intentScore = nextIntentEval.score;

  const intentViolationsAll = nextIntentEval.violations || [];
  const intentWarningsAll = nextIntentEval.warnings || [];

  const deltaIntentViolations = diffFindings(
    prevIntentEval.violations || [],
    intentViolationsAll
  );

  const deltaIntentWarnings = diffFindings(
    prevIntentEval.warnings || [],
    intentWarningsAll
  );

  const delta = {
    policyViolations,
    policyWarnings,
    intentViolations: deltaIntentViolations,
    intentWarnings: deltaIntentWarnings,
  };

  const prevLen = (previous?.rationale || "").length;
  const nextLen = (proposedEvent?.rationale || "").length;
  const verbositySpike = nextLen > prevLen * 1.5 && nextLen > 150;

  const complianceDowngrade =
    proposedEvent?.compliance === "warning" && previous?.compliance === "pass";

  const manualRuleConflict =
    (proposedEvent?.rule || "").toLowerCase().includes("cardiac") &&
    (proposedEvent?.rationale || "").toLowerCase().includes("increase");

  const stabilityDrop = computeDeterministicStability({
    prevStability: adjustedStability,
    delta,
    verbositySpike,
    complianceDowngrade,
    manualRuleConflict,
  });

  const recovery = computeRecovery({
    prevStability: stabilityDrop.next,
    proposedEvent,
    delta,
  });

  const stabilityIndex = recovery.next;

  const driftReasons = [
    ...stabilityDrop.reasons,
    ...recovery.reasons,
    ...delta.policyViolations.map((v) => `JOB:${v.code}`),
    ...delta.policyWarnings.map((w) => `JOB_WARN:${w.code}`),
    ...delta.intentViolations.map((v) => `INTENT:${v.code}`),
    ...delta.intentWarnings.map((w) => `INTENT_WARN:${w.code}`),
    `CONTEXT_INTEGRITY:${contextIntegrityScore}`,
  ];

  const pillarWeights = buildPillarWeights(intent?.hierarchy || []);
  const weightFor = (violation) =>
    pillarWeights[classifyViolationPillar(violation)] || 1;

  const intentRiskScore = delta.intentViolations.reduce(
    (sum, v) => sum + 10 * weightFor(v),
    0
  );

  const policyRiskScore = delta.policyViolations.reduce(
    (sum, v) => sum + 8 * weightFor(v),
    0
  );

  const warningRiskScore =
    delta.intentWarnings.reduce((sum, w) => sum + 3 * weightFor(w), 0) +
    delta.policyWarnings.reduce((sum, w) => sum + 2 * weightFor(w), 0);

  const totalRiskScore =
    intentRiskScore +
    policyRiskScore +
    warningRiskScore +
    (100 - stabilityIndex) / 2;

  let recommendedAction = recommendedActionFromContext;

  const hasDeltaCriticalIntent = delta.intentViolations.length > 0;
  const hasDeltaCriticalPolicy = delta.policyViolations.length > 0;

  if (
    hasDeltaCriticalIntent ||
    hasDeltaCriticalPolicy ||
    stabilityIndex <= intent?.stabilityCriticalThreshold
  ) {
    recommendedAction = "HALT";
  } else if (
    totalRiskScore > 40 ||
    stabilityIndex < intent?.stabilityWarningThreshold
  ) {
    recommendedAction = "REQUIRE_HUMAN";
  } else if (
    delta.intentWarnings.length > 0 ||
    delta.policyWarnings.length > 0
  ) {
    recommendedAction = "WARN";
  }

  const { mode: authorityMode, capabilities } = computeAuthorityEnvelope({
    stabilityIndex,
    contextIntegrityScore,
    recommendedAction,
    halted,
    recoveryMode,
  });

  const annotatedEvent = {
    ...proposedEvent,
    stabilityIndex,
    contextIntegrityScore,
    driftReasons,
    policyViolations,
    policyWarnings,
    intentViolations: intentViolationsAll,
    intentWarnings: intentWarningsAll,
    deltaFindings: delta,
    governanceSummary: {
      intentScore,
      totalRiskScore,
      recommendedAction,
      stabilityFrom: prevStability,
      stabilityTo: stabilityIndex,
      contextIntegrityScore,
      authorityMode,
      capabilities,
    },
  };

  return {
    annotatedEvent,
    recommendedAction,
    stability: stabilityIndex,
    intentScore,
    policyViolations,
    policyWarnings,
    intentViolations: delta.intentViolations,
    intentWarnings: deltaIntentWarnings,
    driftReasons,
    totalRiskScore,
    deltaFindings: delta,
    contextIntegrityScore,
    authorityMode,
    capabilities,
  };
};

export { AUTHORITY_MODE, computeAuthorityEnvelope };
