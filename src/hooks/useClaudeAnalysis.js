// src/hooks/useClaudeAnalysis.js

import { calculateDignityScore } from '../utils/calculateDignityScore.js';
import { useLocalMemory } from '../context/LocalMemoryContext.jsx'; // or wherever your context lives

export const useClaudeAnalysis = async (caseData) => {
  // Simulate API latency (keep for realism)
  await new Promise((r) => setTimeout(r, 1500));

  const { diagnosis, compliance } = caseData;

  // Pull live context from your existing engine
  const { localContext, getAuditTrail } = useLocalMemory?.() || {}; // safe fallback

  // NEW: Compute Layer 3 Context Integrity Score
  const dignityScore = calculateDignityScore(caseData);

  const contextIntegrityScore = computeContextIntegrity({
    localContext,
    recentAudit: getAuditTrail ? getAuditTrail().slice(-10) : [],
    caseData,
  });

  // Simulated reasoning logic (your original — unchanged)
  return {
    summary: `This case involves a diagnosis of ${diagnosis.condition} with a confidence of ${Math.round(
      diagnosis.confidence * 100
    )}%.`,

    rationale: `Claude confirmed the diagnosis aligns with reported symptoms and history. AI reasoning matched CDC guidelines for evaluation of suspected respiratory infections.`,

    suggestions: [
      "Double-check imaging results to rule out comorbidities.",
      "Reassess vitals 24 hours post-intervention.",
      "Ensure patient follow-up is scheduled within 3–5 days."
    ],

    red_flags: Object.values(compliance).includes(false)
      ? ["Non-compliance detected in at least one guideline step."]
      : [],

    // ── Layer 3: Context-Aware Signals (now live) ──
    dignityScore: Math.round(dignityScore),
    contextIntegrityScore: Math.round(contextIntegrityScore), // 0–100 predictive standing
    contextSignals: {
      noveltyLevel: Math.random() > 0.7 ? "high" : "low", // stub — enhance later
      temporalExposure: "medium",                        // stub
      vulnerabilityLevel: "low",
      reasoningQuality: "high",
    },

    dignityMetadata: {
      calculatedAt: new Date().toISOString(),
      factorsConsidered: ["patient-autonomy", "emotional-tone", "coercion-risk", "consent-clarity"],
      contextIntegrityScore: Math.round(contextIntegrityScore),
    }
  };
};

/** 
 * Lightweight Context Integrity Calculator (Layer 3)
 * Feed this into governance runtime for proactive authority narrowing
 */
function computeContextIntegrity({ localContext = {}, recentAudit = [], caseData = {} }) {
  let score = 85; // baseline

  // 1. Temporal drift (long autonomous runs)
  const recentActions = recentAudit.length;
  if (recentActions > 15) score -= 12;

  // 2. Vulnerability signals from context
  if (localContext.ambientContext?.vulnerability === "high") score -= 18;
  if (localContext.userPreferences?.stressLevel > 70) score -= 10;

  // 3. Dignity trajectory influence
  const dignity = caseData.dignityScore || 85;
  if (dignity < 65) score -= 15;

  // 4. Novelty / consistency
  if (!localContext.contexts || localContext.contexts.length < 3) score -= 8;

  return Math.max(30, Math.min(100, score));
}