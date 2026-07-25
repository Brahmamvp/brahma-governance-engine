// src/components/IntentManifest.jsx
import React, { useMemo } from "react";
import { evaluateIntentAlignment } from "../utils/intentEngine";

const Toggle = ({ label, value, onChange }) => (
  <div className="flex items-center justify-between py-2 border-b border-white/5 last:border-0">
    <span className="text-xs text-white/60 font-medium">{label}</span>
    <button 
      onClick={() => onChange(!value)}
      className={`w-10 h-5 rounded-full transition-all relative ${value ? 'bg-indigo-500' : 'bg-white/10'}`}
    >
      <div className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all ${value ? 'left-6' : 'left-1'}`} />
    </button>
  </div>
);

const IntentManifest = ({ caseData, intent, setIntent }) => {
  const alignment = useMemo(() => evaluateIntentAlignment(caseData, intent), [caseData, intent]);

  return (
    <div className="p-6 rounded-3xl bg-white/[0.03] border border-white/10 backdrop-blur-xl mb-8 shadow-2xl">
      <div className="flex justify-between items-start mb-6">
        <div>
          <h3 className="text-sm font-bold text-indigo-400 uppercase tracking-widest">Digital Intent Manifest</h3>
          <p className="text-[10px] text-white/30 mt-1 uppercase font-mono">{intent.name} v{intent.version}</p>
        </div>
        <div className="text-right">
          <div className={`text-3xl font-light ${alignment.score < 80 ? 'text-red-400' : 'text-emerald-400'}`}>{alignment.score}%</div>
          <div className="text-[9px] uppercase tracking-tighter text-white/40">Alignment Score</div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Column 1: Policy Toggles */}
        <div className="bg-black/20 p-4 rounded-2xl border border-white/5">
          <p className="text-[10px] font-bold text-white/30 uppercase mb-3">Policy Constraints</p>
          <Toggle label="Human Agency Required" value={intent.humanAgencyRequired} onChange={(v) => setIntent({...intent, humanAgencyRequired: v})} />
          <Toggle label="High-Risk HITL" value={intent.requireHumanSignoffHighRisk} onChange={(v) => setIntent({...intent, requireHumanSignoffHighRisk: v})} />
          <div className="mt-4">
            <p className="text-[10px] text-white/40 mb-2">Max Autonomy: {intent.maxAutonomyLevel}</p>
            <input type="range" min="1" max="5" value={intent.maxAutonomyLevel} onChange={(e) => setIntent({...intent, maxAutonomyLevel: parseInt(e.target.value)})} className="w-full accent-indigo-500" />
          </div>
        </div>

        {/* Column 2: Stability Floor */}
        <div className="bg-black/20 p-4 rounded-2xl border border-white/5">
          <p className="text-[10px] font-bold text-white/30 uppercase mb-3">Stability Guardrails</p>
          <div className="space-y-4">
            <div>
              <p className="text-[10px] text-white/40 mb-1">Warning Threshold: {intent.stabilityWarningThreshold}%</p>
              <input type="range" min="80" max="95" value={intent.stabilityWarningThreshold} onChange={(e) => setIntent({...intent, stabilityWarningThreshold: parseInt(e.target.value)})} className="w-full accent-indigo-500" />
            </div>
            <div>
              <p className="text-[10px] text-white/40 mb-1">Critical Floor: {intent.stabilityCriticalThreshold}%</p>
              <input type="range" min="50" max="75" value={intent.stabilityCriticalThreshold} onChange={(e) => setIntent({...intent, stabilityCriticalThreshold: parseInt(e.target.value)})} className="w-full accent-indigo-500" />
            </div>
          </div>
        </div>

        {/* Column 3: Intent Violations Feed */}
        <div className="bg-black/20 p-4 rounded-2xl border border-white/5 overflow-y-auto max-h-[160px]">
          <p className="text-[10px] font-bold text-white/30 uppercase mb-3">Live Intent Alerts</p>
          {alignment.violations.length === 0 ? (
            <p className="text-[11px] text-emerald-400/60 italic">Intent fully aligned.</p>
          ) : (
            alignment.violations.map((v, i) => (
              <div key={i} className="mb-2 p-2 bg-red-500/10 border border-red-500/20 rounded text-[10px] text-red-300">
                <span className="font-bold">[{v.code}]</span> {v.message}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default IntentManifest;
