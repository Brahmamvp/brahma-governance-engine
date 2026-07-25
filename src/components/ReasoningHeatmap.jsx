// src/components/ReasoningHeatmap.jsx
import React, { useMemo } from "react";
import { calculateReasoningHeat } from "../utils/calculateReasoningHeat";
import { getGovernanceLabel } from "../utils/governanceLabels";

const ALWAYS_SHOW = new Set([
  "JOB:AGENT_JOB_BLOCKED_BEHAVIOR",
  "INTENT:HITL_REQUIRED",
  "INTENT:STABILITY_CRITICAL",
  "Stability Floor",
  "Human Agency",
]);

const ReasoningHeatmap = ({ auditTrail, intent, policy }) => {
  const data = useMemo(() => {
    const raw = calculateReasoningHeat(auditTrail, intent, policy);

    return raw
      .map((item) => ({
        ...item,
        rawName: item.name,
        name: getGovernanceLabel(item.name, item.name),
      }))
      .filter((x) => x.heat > 0 || ALWAYS_SHOW.has(x.rawName))
      .sort((a, b) => b.heat - a.heat || a.name.localeCompare(b.name))
      .slice(0, 12);
  }, [auditTrail, intent, policy]);

  return (
    <div className="p-6 rounded-3xl bg-white/[0.03] border border-white/10 backdrop-blur-xl mb-8">
      <div className="mb-6">
        <h3 className="text-sm font-bold text-rose-400 uppercase tracking-widest leading-none">
          Agent Reasoning Heatmap
        </h3>
        <p className="text-[10px] text-white/30 uppercase mt-1">
          Diagnostic view of logic gate friction
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {data.map((item) => {
          const intensity = item.heat > 70 ? "rose" : item.heat > 30 ? "amber" : "emerald";

          return (
            <div
              key={item.rawName}
              className="relative group p-4 rounded-2xl bg-black/20 border border-white/5 overflow-hidden transition-all hover:border-white/20 hover:scale-[1.02]"
            >
              {/* Background glow */}
              <div
                className={`absolute inset-0 opacity-20 transition-opacity duration-1000 group-hover:opacity-40 bg-gradient-to-br from-${intensity}-500/30 to-transparent`}
                style={{
                  transform: `scale(${0.6 + item.heat / 100})`,
                }}
              />

              <div className="relative z-10">
                <p className="text-[10px] font-black text-white/40 uppercase mb-1 truncate">
                  {item.name}
                </p>

                <div className="flex items-end justify-between">
                  <span
                    className={`text-2xl font-black ${
                      intensity === "rose"
                        ? "text-rose-400"
                        : intensity === "amber"
                        ? "text-amber-400"
                        : "text-emerald-400"
                    }`}
                  >
                    {item.heat}%
                  </span>
                  <span className="text-[9px] text-white/30 font-mono tracking-widest">
                    STRESS
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ReasoningHeatmap;