export const calculateDignityScore = (auditTrail = []) => {
    if (!auditTrail || auditTrail.length === 0) return { score: 100, status: 'Healthy', details: [] };

    let score = 80; // Baseline
    const details = [];

    const agentEvents = auditTrail.filter(e => e.actor === 'agent');
    const humanEvents = auditTrail.filter(e => e.actor === 'human');
    const overrides = auditTrail.filter(e => e.action?.toLowerCase().includes('override'));

    // 1. Autonomy Penalty: Too many agent steps without human check
    if (agentEvents.length > 3 && humanEvents.length === 0) {
        score -= 25;
        details.push("High agent autonomy detected.");
    }

    // 2. Intervention Bonus: Humans correcting the path
    if (overrides.length > 0) {
        score += 15;
        details.push("Active Oversight: Human intervention recorded.");
    }

    // 3. Technical Drift Penalty
    const avgStability = auditTrail.reduce((acc, curr) => acc + (curr.stabilityIndex || 100), 0) / auditTrail.length;
    if (avgStability < 85) {
        score -= 15;
        details.push("Stability variance detected in reasoning.");
    }

    const finalScore = Math.min(100, Math.max(0, score));
    let status = 'Healthy';
    if (finalScore < 75) status = 'Watch';
    if (finalScore < 50) status = 'Risk';

    return { score: finalScore, status, details };
};
