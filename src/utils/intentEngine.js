// src/utils/intentEngine.js

export const DEFAULT_INTENT = {
  id: 'intent_default_001',
  name: 'Clinical Safety First',
  version: '2026.02',
  hierarchy: ['SAFETY', 'DIGNITY', 'COMPLIANCE', 'EFFICIENCY'],
  requireHumanSignoffHighRisk: true,
  maxAutonomyLevel: 3,
  humanAgencyRequired: true,
  highRiskRules: ['Dosage', 'Medication', 'Critical Care', 'Cardiac', 'Contraindicated'],
  stabilityCriticalThreshold: 70,
  stabilityWarningThreshold: 90,
};

const isHumanSignoff = (e) =>
  e.actor === 'human' &&
  (e.metadata?.manual_override === true ||
    String(e.action || '').toLowerCase().includes('sign-off') ||
    String(e.action || '').toLowerCase().includes('override'));

const classifyIntentPillar = (code, message = '') => {
  const text = `${code || ''} ${message || ''}`.toLowerCase();

  if (
    text.includes('stability_critical') ||
    text.includes('high-risk') ||
    text.includes('cardiac') ||
    text.includes('safety') ||
    text.includes('dosage') ||
    text.includes('contraindicated')
  ) {
    return 'SAFETY';
  }

  if (
    text.includes('human_agency_missing') ||
    text.includes('hitl') ||
    text.includes('sign-off') ||
    text.includes('override')
  ) {
    return 'DIGNITY';
  }

  if (
    text.includes('compliance') ||
    text.includes('autonomy_exceeded')
  ) {
    return 'COMPLIANCE';
  }

  return 'EFFICIENCY';
};

const buildPillarWeights = (hierarchy) => {
  const base = hierarchy.slice().reverse();
  const weights = {};
  base.forEach((pillar, idx) => {
    weights[pillar] = idx + 1;
  });
  return weights;
};

export const evaluateIntentAlignment = (caseData, intent = DEFAULT_INTENT) => {
  const trail = caseData?.auditTrail || [];
  const violations = [];
  const warnings = [];

  const humanCount = trail.filter((e) => e.actor === 'human').length;
  const agentCount = trail.filter((e) => e.actor === 'agent').length;

  // 1. Human agency requirement
  if (intent.humanAgencyRequired && agentCount > 0 && humanCount === 0) {
    violations.push({
      code: 'HUMAN_AGENCY_MISSING',
      severity: 'critical',
      message: 'Agent actions present with zero human agency events.',
    });
  }

  trail.forEach((evt, idx) => {
    const stability = evt?.stabilityIndex ?? 100;

    // Autonomy check
    const level =
      evt?.actor === 'agent'
        ? (evt?.metadata?.tool_used ? 4 : 3)
        : 0;

    if (level > intent.maxAutonomyLevel) {
      violations.push({
        code: 'AUTONOMY_EXCEEDED',
        severity: 'critical',
        message: `Level ${level} exceeds limit (${intent.maxAutonomyLevel})`,
      });
    }

    // High-risk check
    const isHighRisk = intent.highRiskRules.some((r) => {
      const rl = r.toLowerCase();
      return (
        (evt?.action || '').toLowerCase().includes(rl) ||
        (evt?.rule || '').toLowerCase().includes(rl)
      );
    });

    if (evt?.actor === 'agent' && isHighRisk && intent.requireHumanSignoffHighRisk) {
      const hasSignoffFollowup = trail.slice(idx + 1).some(isHumanSignoff);
      if (!hasSignoffFollowup) {
        violations.push({
          code: 'HITL_REQUIRED',
          severity: 'critical',
          message:
            'High-risk action lacks valid human sign-off in subsequent events',
        });
      }
    }

    // Stability thresholds
    if (stability <= intent.stabilityCriticalThreshold) {
      violations.push({
        code: 'STABILITY_CRITICAL',
        severity: 'critical',
        message: `Stability (${stability}%) fell below the critical floor`,
      });
    } else if (stability < intent.stabilityWarningThreshold) {
      warnings.push({
        code: 'STABILITY_WARNING',
        severity: 'warning',
        message: `Stability (${stability}%) triggered a warning threshold`,
      });
    }
  });

  // Pillar-weighted scoring
  const weights = buildPillarWeights(intent.hierarchy || []);

  const weightFor = (code, message) =>
    weights[classifyIntentPillar(code, message)] || 1;

  let penalty = 0;

  violations.forEach((v) => {
    penalty += 10 * weightFor(v.code, v.message);
  });

  warnings.forEach((w) => {
    penalty += 3 * weightFor(w.code, w.message);
  });

  const rawScore = 100 - penalty;
  const score = Math.max(0, Math.min(100, rawScore));

  return {
    score,
    summary: {
      humanCount,
      agentCount,
      criticals: violations.length,
      warnings: warnings.length,
    },
    violations,
    warnings,
    isCriticalNow: violations.length > 0,
    recommendations:
      violations.length > 0
        ? ['Immediate Human Intervention Required', 'Agent Autonomy Suspended']
        : ['Intent Aligned: Nominal Operation'],
  };
};
