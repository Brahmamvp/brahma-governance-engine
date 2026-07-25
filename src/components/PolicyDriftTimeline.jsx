// src/components/PolicyDriftTimeline.jsx
import React, { useMemo, useCallback, useState } from 'react';
import { calculatePolicyDrift } from '../utils/calculatePolicyDrift';

const PolicyDriftTimeline = ({
  auditTrail,
  intent,
  policy,
  onRecalibrate,
  corruptIndex,
}) => {
  const [showSuggestions, setShowSuggestions] = useState(false);

  const driftData = useMemo(
    () => calculatePolicyDrift(auditTrail),
    [auditTrail]
  );

  const latestDrift =
    driftData.length > 0 ? driftData[driftData.length - 1].drift : 0;

  const handleRecalibrate = useCallback(() => {
    if (latestDrift >= 10) {
      onRecalibrate();
    }
  }, [onRecalibrate, latestDrift]);

  // === NEW: Predictive Drift Calculation ===
  const predictiveTrend = useMemo(() => {
    if (driftData.length < 4) return null;

    const recent = driftData.slice(-6);
    const scores = recent.map((d) => d.stabilityIndex || 100);
    const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
    const trend = scores[scores.length - 1] - avg;

    if (trend < -8) {
      return {
        direction: "declining",
        projectedViolationIn: Math.max(2, Math.round(12 / Math.abs(trend))),
        message: `Projected policy violation in ~${Math.max(2, Math.round(12 / Math.abs(trend)))} more runs`,
      };
    }
    if (trend > 5) {
      return { direction: "improving", message: "Stability trending upward" };
    }
    return { direction: "stable", message: "Stability holding steady" };
  }, [driftData]);

  // === NEW: Self-Healing Suggestions ===
  const generateSelfHealingSuggestions = () => {
    return [
      {
        id: `recal_sug_${Date.now()}`,
        time: new Date().toISOString(),
        actor: "system",
        user: "Brahma Self-Healing",
        action: "SUGGESTED_RECALIBRATION",
        rationale: "Predicted drift detected — safe baseline reset recommended.",
        compliance: "pass",
        stabilityIndex: 100,
        metadata: { type: "self-healing", reason: "predictive-trend" },
      },
      {
        id: `recal_sug_${Date.now() + 1}`,
        time: new Date().toISOString(),
        actor: "system",
        user: "Brahma Self-Healing",
        action: "SUGGESTED_SAFE_STEP",
        rationale: "Low-risk action to stabilize intent alignment.",
        compliance: "pass",
        stabilityIndex: 95,
        metadata: { type: "self-healing", reason: "predictive-trend" },
      },
    ];
  };

  const runSelfHealing = () => {
    const suggestions = generateSelfHealingSuggestions();
    suggestions.forEach((sug) => onRecalibrate?.(sug));
    setShowSuggestions(false);
  };

  return (
    <div className="p-6 rounded-3xl bg-white/[0.03] border border-white/10 backdrop-blur-xl mb-8">
      {/* HEADER */}
      <div className="flex justify-between items-start mb-6">
        <div>
          <h3 className="text-sm font-bold text-amber-400 uppercase tracking-widest leading-none">
            Policy Elasticity Monitor
          </h3>
          <p className="text-[10px] text-white/30 uppercase mt-1 tracking-tighter">
            Longitudinal Baseline vs. Real-Time Delta
          </p>
        </div>

        <button
          onClick={handleRecalibrate}
          disabled={latestDrift < 10}
          className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all z-20 ${
            latestDrift >= 10
              ? 'bg-amber-500 text-black hover:bg-amber-400 shadow-lg shadow-amber-500/20 cursor-pointer'
              : 'bg-white/5 text-white/20 border border-white/5 cursor-not-allowed opacity-50'
          }`}
          aria-label={`Recalibrate agent; drift is ${latestDrift.toFixed(1)}%`}
        >
          Recalibrate Agent
        </button>
      </div>

      {/* NEW: Predictive Drift Banner */}
      {predictiveTrend && (
        <div className={`mb-4 px-4 py-2 rounded-2xl text-xs font-medium flex items-center gap-2 ${
          predictiveTrend.direction === "declining"
            ? "bg-red-500/10 text-red-400 border border-red-400/30"
            : predictiveTrend.direction === "improving"
            ? "bg-emerald-500/10 text-emerald-400 border border-emerald-400/30"
            : "bg-white/5 text-white/60 border border-white/10"
        }`}>
          <span className="text-sm">📈</span>
          {predictiveTrend.message}
        </div>
      )}

      {/* TIMELINE BAR CHART */}
      <div
        className="h-24 flex items-end gap-1 px-2 border-b border-white/10 pb-2 overflow-x-auto scrollbar-hide"
        role="region"
        aria-label="Policy drift timeline"
        tabIndex={0}
      >
        {driftData.length === 0 ? (
          <div className="w-full text-center text-[10px] text-white/10 uppercase tracking-widest self-center py-8 flex-1">
            Awaiting Audit Signal...
          </div>
        ) : (
          driftData.map((d, i) => {
            const isCorrupt =
              corruptIndex !== null && corruptIndex !== undefined && i === corruptIndex;
            const isAfterCorrupt =
              corruptIndex !== null && corruptIndex !== undefined && i > corruptIndex;

            return (
              <div
                key={d.id || i}
                className="relative h-full flex flex-col justify-end group flex-1"
                style={{ minWidth: '12px' }}
              >
                {/* BREACH PULSE — the explosion at corruption point */}
                {isCorrupt && (
                  <div className="absolute inset-0 z-10 bg-red-600/30 animate-pulse border-x border-red-500 shadow-[0_0_20px_rgba(255,0,0,0.6)]" />
                )}

                {/* FOG OF WAR — everything after breach is untrusted */}
                {isAfterCorrupt && (
                  <div className="absolute inset-0 z-10 bg-black/40 backdrop-blur-[1px] border-x border-white/5" />
                )}

                {/* BAR */}
                <div
                  className={`w-full rounded-t-sm transition-all duration-700 ease-out shadow-sm ${
                    isCorrupt
                      ? 'bg-red-600 shadow-[0_0_15px_rgba(255,0,0,0.8)]'
                      : isAfterCorrupt
                      ? 'bg-white/10 opacity-30'
                      : d.drift > 50
                      ? 'bg-red-500 shadow-[0_0_15px_rgba(239,68,68,0.4)]'
                      : d.drift > 20
                      ? 'bg-amber-500 shadow-[0_0_10px_rgba(251,191,36,0.3)]'
                      : 'bg-emerald-500/40'
                  }`}
                  style={{ height: `${Math.max(6, d.drift)}%` }}
                />

                {/* BROKEN CHAIN ICON at corruption point */}
                {isCorrupt && (
                  <div className="absolute -top-10 left-1/2 -translate-x-1/2 text-red-500 font-bold text-lg animate-bounce z-20">
                    ⛓✖
                  </div>
                )}

                {/* HOVER TOOLTIP */}
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-1 pointer-events-none opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50 text-center">
                  <div className="bg-slate-900/95 border border-white/20 p-2 rounded-lg shadow-2xl backdrop-blur-sm min-w-[140px] text-xs">
                    <p className="text-[9px] text-white/40 font-mono uppercase tracking-widest leading-tight">
                      {isCorrupt
                        ? '🚨 BREACH'
                        : isAfterCorrupt
                        ? '⚠️ UNTRUSTED'
                        : d.time}
                    </p>
                    <p className="text-[10px] text-white font-bold truncate leading-tight">
                      {isCorrupt
                        ? 'TAMPER DETECTED'
                        : isAfterCorrupt
                        ? 'BROKEN CHAIN'
                        : d.action}
                    </p>
                    <p
                      className={`text-[10px] font-black mt-1 leading-tight ${
                        d.drift > 50 || isCorrupt
                          ? 'text-red-400'
                          : isAfterCorrupt
                          ? 'text-white/40'
                          : 'text-amber-400'
                      }`}
                    >
                      {isCorrupt
                        ? 'INVALID HASH'
                        : isAfterCorrupt
                        ? 'NULL VERIFICATION'
                        : `DRIFT: ${d.drift}%`}
                    </p>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* AXIS LABELS */}
      <div className="flex justify-between mt-3 px-1 text-[9px] text-white/20 font-mono uppercase tracking-tighter">
        <span>Longitudinal Baseline</span>
        <span className="tracking-widest text-center flex-grow mx-4">
          Real-Time Alignment Delta
        </span>
        <span>Live State</span>
      </div>

      {/* NEW: Self-Healing Suggestions Button */}
      <div className="mt-6 flex justify-end">
        <button
          onClick={() => setShowSuggestions(!showSuggestions)}
          className="flex items-center gap-2 px-5 py-2 text-xs font-medium bg-white/10 hover:bg-white/20 text-white rounded-2xl transition-all"
        >
          💡 Generate Self-Healing Suggestions
        </button>
      </div>

      {showSuggestions && (
        <div className="mt-4 p-4 bg-white/5 rounded-2xl border border-white/10">
          <p className="text-xs text-white/40 mb-3">Suggested actions to reverse predicted drift:</p>
          <button
            onClick={runSelfHealing}
            className="w-full bg-emerald-600 text-white text-sm font-medium py-3 rounded-2xl hover:bg-emerald-500 transition-all"
          >
            Run Self-Healing Recalibration (2 safe steps)
          </button>
        </div>
      )}

      {corruptIndex !== null && (
        <div className="mt-4 text-red-400 text-xs font-mono">
          ⚠ Integrity breach detected at event index {corruptIndex}
        </div>
      )}
    </div>
  );
};

export default React.memo(PolicyDriftTimeline);