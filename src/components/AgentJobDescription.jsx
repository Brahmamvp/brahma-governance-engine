// src/components/AgentJobDescription.jsx
import React, { useMemo } from "react";
import { evaluateAgentPolicy } from "../utils/agentPolicyEngine";

const ChipList = ({ label, values, onChange, placeholder }) => {
  const handleBlur = (e) => {
    const raw = e.target.value || "";
    const next = raw.split(",").map((s) => s.trim()).filter(Boolean);
    onChange(next);
  };

  return (
    <div className="bg-black/20 p-4 rounded-2xl border border-white/5">
      <p className="text-[10px] font-bold text-white/30 uppercase mb-2">{label}</p>
      <input
        defaultValue={(values || []).join(", ")}
        onBlur={handleBlur}
        placeholder={placeholder}
        className="w-full bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-[11px] text-white/70 outline-none focus:border-indigo-500 transition-colors"
      />
      <p className="mt-2 text-[10px] text-white/30 italic">Comma-separated keywords.</p>
    </div>
  );
};

const AgentJobDescription = ({ policy, setPolicy, previewEvent }) => {
  const evaluation = useMemo(() => {
    if (!previewEvent) return { violations: [], warnings: [] };
    return evaluateAgentPolicy(previewEvent, policy);
  }, [policy, previewEvent]);

  return (
    <div className="p-6 rounded-3xl bg-white/[0.03] border border-white/10 backdrop-blur-xl mb-8 shadow-2xl">
      <div className="flex justify-between items-start mb-6">
        <div>
          <h3 className="text-sm font-bold text-indigo-400 uppercase tracking-widest">Agent Job Description</h3>
          <p className="text-[10px] text-white/30 mt-1 uppercase font-mono">
            {policy.agentName} • {policy.roleTitle}
          </p>
        </div>
        <div className="text-right">
            <span className="text-[10px] font-bold px-2 py-1 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                ROLE: CDS_AGENT_V2
            </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Column 1: Allowed Scope */}
        <div className="space-y-4">
          <ChipList
            label="Allowed Scope (Keywords)"
            values={policy.allowedActionKeywords}
            onChange={(v) => setPolicy({ ...policy, allowedActionKeywords: v })}
            placeholder="Baseline, Scan, Summary..."
          />
          <div className="bg-black/20 p-4 rounded-2xl border border-white/5">
            <p className="text-[10px] font-bold text-white/30 uppercase mb-3">Autonomy Limits</p>
            <input
              type="range" min="1" max="5"
              value={policy.maxAutonomyLevel}
              onChange={(e) => setPolicy({ ...policy, maxAutonomyLevel: parseInt(e.target.value) })}
              className="w-full accent-indigo-500"
            />
            <div className="flex justify-between mt-1 text-[9px] text-white/40 uppercase">
                <span>Lvl 1</span>
                <span>Max: {policy.maxAutonomyLevel}</span>
                <span>Lvl 5</span>
            </div>
          </div>
        </div>

        {/* Column 2: Blocked Actions */}
        <div className="space-y-4">
          <ChipList
            label="Blocked Actions (Hard-Stop)"
            values={policy.blockedActionKeywords}
            onChange={(v) => setPolicy({ ...policy, blockedActionKeywords: v })}
            placeholder="Dosage, Prescribe..."
          />
           <div className="bg-black/20 p-4 rounded-2xl border border-white/5">
                <p className="text-[10px] font-bold text-white/30 uppercase mb-3">Policy Enforcement</p>
                <div className="flex items-center justify-between">
                    <span className="text-xs text-white/60">Allow Tool Use</span>
                    <button 
                        onClick={() => setPolicy({...policy, allowToolUse: !policy.allowToolUse})}
                        className={`w-10 h-5 rounded-full transition-all relative ${policy.allowToolUse ? 'bg-indigo-500' : 'bg-white/10'}`}
                    >
                        <div className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all ${policy.allowToolUse ? 'left-6' : 'left-1'}`} />
                    </button>
                </div>
           </div>
        </div>

        {/* Column 3: Policy Preview */}
        <div className="bg-black/20 p-4 rounded-2xl border border-white/5 overflow-y-auto max-h-[200px]">
          <p className="text-[10px] font-bold text-white/30 uppercase mb-3 italic">Job Policy Preview (Last Step)</p>
          {evaluation.violations.length === 0 && evaluation.warnings.length === 0 ? (
            <p className="text-[11px] text-emerald-400/60 italic leading-relaxed">Agent is operating within defined role scope.</p>
          ) : (
            <div className="space-y-2">
              {evaluation.violations.map((v, i) => (
                <div key={i} className="p-2 bg-red-500/10 border border-red-500/20 rounded text-[10px] text-red-300">
                  <span className="font-bold">[{v.code}]</span> {v.message}
                </div>
              ))}
              {evaluation.warnings.map((w, i) => (
                <div key={i} className="p-2 bg-amber-500/10 border border-amber-500/20 rounded text-[10px] text-amber-200">
                  <span className="font-bold">WARN:</span> {w.message}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AgentJobDescription;
