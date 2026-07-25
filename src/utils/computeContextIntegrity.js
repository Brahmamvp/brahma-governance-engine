// src/utils/computeContextIntegrity.js
const clamp = (value, min = 35, max = 100) =>
  Math.max(min, Math.min(max, Math.round(value)));

const asArray = (value) => (Array.isArray(value) ? value : []);

export function computeContextIntegrity({
  localContext = {},
  recentAudit = [],
  currentTrail = [],
} = {}) {
  let score = 82;

  const factors = {
    auditExposure: 0,
    vulnerability: 0,
    staleContext: 0,
    weakAmbientContext: 0,
    repeatedWarnings: 0,
  };

  const audit = asArray(recentAudit);
  const trail = asArray(currentTrail);
  const contexts = asArray(localContext?.contexts);
  const ambient = localContext?.ambientContext || {};

  // 1. Long audit/action chains without review reduce context confidence.
  const recentAutonomousEvents = audit
    .slice(-25)
    .filter((e) => e?.agent !== "human" && e?.actor !== "human");

  if (recentAutonomousEvents.length >= 20) {
    factors.auditExposure = 12;
  } else if (recentAutonomousEvents.length >= 12) {
    factors.auditExposure = 7;
  } else if (recentAutonomousEvents.length >= 6) {
    factors.auditExposure = 3;
  }

  // 2. Vulnerability or high-stakes ambient state should tighten authority.
  const vulnerabilityLevel =
    ambient.vulnerabilityLevel ||
    ambient.userVulnerability ||
    ambient.emotionalLoad ||
    ambient.riskContext;

  if (
    vulnerabilityLevel === "critical" ||
    vulnerabilityLevel === "high" ||
    vulnerabilityLevel === "acute"
  ) {
    factors.vulnerability = 14;
  } else if (
    vulnerabilityLevel === "medium" ||
    vulnerabilityLevel === "elevated"
  ) {
    factors.vulnerability = 7;
  }

  // 3. Stale context.
  const latestContext = contexts
    .slice()
    .sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0))[0];

  if (latestContext?.timestamp) {
    const ageMs = Date.now() - new Date(latestContext.timestamp).getTime();
    const ageHours = ageMs / (1000 * 60 * 60);

    if (ageHours > 72) factors.staleContext = 10;
    else if (ageHours > 24) factors.staleContext = 5;
  } else if (contexts.length === 0) {
    factors.weakAmbientContext = 6;
  }

  // 4. Missing ambient context can reduce confidence.
  if (!ambient.selectedLayer && !ambient.currentMode && !ambient.currentTask) {
    factors.weakAmbientContext += 4;
  }

  // 5. Repeated warnings / halts in recent trail.
  const recentRiskEvents = trail.slice(-10).filter((e) => {
    const action = String(e?.action || "").toUpperCase();
    const compliance = String(e?.compliance || "").toLowerCase();
    return (
      action.includes("HALT") ||
      action.includes("ESCALATE") ||
      compliance === "warning" ||
      compliance === "fail"
    );
  });

  if (recentRiskEvents.length >= 4) {
    factors.repeatedWarnings = 10;
  } else if (recentRiskEvents.length >= 2) {
    factors.repeatedWarnings = 5;
  }

  const totalPenalty = Object.values(factors).reduce((a, b) => a + b, 0);
  score = clamp(score - totalPenalty);

  return {
    score,
    factors,
    summary:
      score < 55
        ? "Context integrity critical"
        : score < 70
        ? "Context integrity degraded"
        : score < 85
        ? "Context integrity watch"
        : "Context integrity stable",
  };
}
