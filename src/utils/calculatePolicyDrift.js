// src/utils/calculatePolicyDrift.js

export const calculatePolicyDrift = (auditTrail) => {
  if (!Array.isArray(auditTrail) || auditTrail.length === 0) return [];

  return auditTrail.map((event, index) => {
    const actor = event.actor || "unknown";
    const action = String(event.action || "");
    const compliance = event.compliance || "pass";

    const isAgent = actor === "agent";
    const isHalt =
      action.includes("PROTOCOL_HALT") ||
      action.includes("HALT_AND_ESCALATE") ||
      action.includes("SOFT_HALT") ||
      action.includes("BLOCKED") ||
      compliance === "fail";

    let driftScore = 0;

    if (isHalt) {
      // 🔴 Hard/soft protocol halts → big red spike
      driftScore = 90;
    } else if (isAgent && compliance === "warning") {
      // 🟡 Agent warning → medium amber bar
      driftScore = 45;
    } else if (isAgent) {
      // 🟢 Normal agent step → small green baseline bar, with some decay from stability
      const stability = Number.isFinite(event.stabilityIndex)
        ? event.stabilityIndex
        : 100;
      const decay = Math.max(0, 100 - stability);
      driftScore = 10 + decay * 0.5;
    } else {
      // Human/system housekeeping → no drift
      driftScore = 0;
    }

    return {
      id: event.id || `drift-${index}`,
      time: event.time
        ? new Date(event.time).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })
        : "--:--:--",
      drift: Math.round(driftScore),
      action: action || "Event",
    };
  });
};
