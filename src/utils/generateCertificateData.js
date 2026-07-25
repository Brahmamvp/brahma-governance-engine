// src/utils/generateCertificateData.js

import { evaluateIntentAlignment } from "./intentEngine";
import { calculateDignityScore } from "./calculateDignityScore";

/**
 * Generates immutable certificate metadata from:
 * - audit trail
 * - intent manifest
 * - agent policy
 *
 * Designed for:
 * - Audit continuity
 * - Governance verification
 * - Sentinel halt resolution tracking
 */
export const generateCertificateData = (caseData, intent, policy) => {
  const alignment = evaluateIntentAlignment(caseData, intent);
  const dignity = calculateDignityScore(caseData.auditTrail);

  const trail = caseData.auditTrail || [];

  const t = (x) => {
    const n = new Date(x).getTime();
    return Number.isFinite(n) ? n : 0;
  };

  // ----------------------------------------------------
  // 1) HALT TRACKING (Soft + Hard)
  // ----------------------------------------------------
  const haltEvents = trail.filter(
    (e) =>
      e.action === "PROTOCOL_HALT_AND_ESCALATE" ||
      e.action === "PROTOCOL_SOFT_HALT_AND_REVIEW"
  );

  const lastHaltTime =
    haltEvents.length > 0
      ? t(haltEvents[haltEvents.length - 1].time)
      : 0;

  // Human overrides clear the Sentinel latch
  const overrideEvents = trail.filter(
    (e) => e.metadata?.manual_override === true
  );

  const lastOverrideTime =
    overrideEvents.length > 0
      ? t(overrideEvents[overrideEvents.length - 1].time)
      : 0;

  // Halt is considered resolved ONLY if override happened after halt
  const isResolved =
    lastHaltTime === 0 || lastOverrideTime > lastHaltTime;

  // ----------------------------------------------------
  // 2) CERTIFICATION CONDITIONS
  // ----------------------------------------------------
  const noActiveCriticals = alignment?.summary?.criticals === 0;
  const meetsIntentScore = alignment?.score >= 90;

  const isCertified =
    noActiveCriticals &&
    meetsIntentScore &&
    isResolved;

  // ----------------------------------------------------
  // 3) DETERMINISTIC CERTIFICATE ID
  // (No randomness — audit safe)
  // ----------------------------------------------------
  const lastEventTime =
    trail.length > 0 ? t(trail[trail.length - 1].time) : 0;

  const suffix = String(
    (lastEventTime + trail.length) % 100000
  ).padStart(5, "0");

  const caseSuffix =
    caseData?.caseId?.split("_")?.[1] || "001";

  const certId = `BRM-${caseSuffix}-${suffix}`;

  // ----------------------------------------------------
  // 4) INTEGRITY SEAL STATE
  // ----------------------------------------------------
  let integritySeal = "STANDARD_PASS";

  if (lastHaltTime > 0 && isResolved) {
    integritySeal = "SENTINEL_VERIFIED";
  }

  if (lastHaltTime > 0 && !isResolved) {
    integritySeal = "REVIEW_REQUIRED";
  }

  // ----------------------------------------------------
  // 5) FINAL CERTIFICATE OBJECT
  // ----------------------------------------------------
  return {
    issueDate: new Date().toLocaleDateString(),

    certId,

    patientName: caseData.patientName,

    intentId: intent.id,
    intentVersion: intent.version,

    policyId: policy.id,
    policyVersion: policy.version,

    intentAlignment: alignment.score,
    dignityScore: dignity.score,

    oversightStatus: dignity.status,

    criticalViolations: alignment.summary.criticals,
    totalEvents: trail.length,

    isCertified,

    // STANDARD_PASS | SENTINEL_VERIFIED | REVIEW_REQUIRED
    integritySeal,
  };
};