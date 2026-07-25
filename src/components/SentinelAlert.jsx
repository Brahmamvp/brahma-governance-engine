// src/components/SentinelAlert.jsx
import React, { useMemo } from "react";
import {
  getGovernanceLabel,
  codeToGovernanceToken,
} from "../utils/governanceLabels";

const severityLabel = (sev) => {
  const s = String(sev || "").toLowerCase();
  if (s === "critical") return "CRITICAL";
  if (s === "warning") return "WARNING";
  return "ALERT";
};

const SentinelAlert = ({
  isHalted,
  violations = [],
  onOverride,
  lastHaltEvent = null,
}) => {
  if (!isHalted) return null;

  const mode =
    lastHaltEvent?.action === "PROTOCOL_SOFT_HALT_AND_REVIEW" ? "SOFT" : "HARD";

  const layer = lastHaltEvent?.metadata?.layer;

  const prettyViolations = useMemo(() => {
    const items = (violations || []).map((v) => {
      const code = v?.code || "";
      const token = codeToGovernanceToken(code);

      // Prefer canonical label resolution (token OR code)
      const friendly =
        getGovernanceLabel(token || code, "Governance: Intervention Required") ||
        "Governance: Intervention Required";

      return {
        raw: v,
        token,
        friendly,
        key: `${code}::${v?.message || ""}`,
      };
    });

    // De-dupe
    const seen = new Set();
    return items.filter((x) => {
      if (seen.has(x.key)) return false;
      seen.add(x.key);
      return true;
    });
  }, [violations]);

  const headline =
    mode === "SOFT"
      ? "Brahma Sentinel: Review Required"
      : "Brahma Sentinel: Protocol Halt";

  const subcopy =
    mode === "SOFT"
      ? "Potential governance risk detected. Autonomy has been paused pending human review."
      : "Critical governance risk detected. Autonomous actions have been suspended to prevent clinical harm.";

  const layerChip =
    layer === "JOB_DESCRIPTION"
      ? "JOB LAYER"
      : layer === "INTENT"
      ? "INTENT LAYER"
      : "GOVERNANCE";

  return (
    <div className="fixed bottom-10 left-1/2 transform -translate-x-1/2 z-[100] w-full max-w-xl animate-in fade-in slide-in-from-bottom-10 duration-500 px-4">
      <div
        className={`backdrop-blur-xl border-2 p-6 rounded-3xl shadow-2xl transition-all duration-500
        ${
          mode === "SOFT"
            ? "bg-amber-950/90 border-amber-500/50 shadow-amber-500/20"
            : "bg-red-950/95 border-red-500/50 shadow-red-500/30"
        }`}
      >
        <div className="flex items-start gap-4">
          <div
            className={`${
              mode === "SOFT" ? "bg-amber-500" : "bg-red-500"
            } p-2 rounded-full animate-pulse`}
          >
            <svg
              className="w-6 h-6 text-white"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
          </div>

          <div className="flex-grow">
            <div className="flex items-center justify-between gap-3 mb-2">
              <h3
                className={`${
                  mode === "SOFT" ? "text-amber-300" : "text-red-400"
                } font-black text-lg uppercase tracking-tight`}
              >
                {headline}
              </h3>
              <span
                className={`text-[10px] font-black px-2 py-1 rounded border uppercase tracking-widest
                ${
                  mode === "SOFT"
                    ? "bg-amber-500/20 text-amber-200 border-amber-500/30"
                    : "bg-red-500/20 text-red-200 border-red-500/30"
                }`}
              >
                {layerChip}
              </span>
            </div>

            <p className="text-white/70 text-sm mb-4 leading-relaxed">
              {subcopy}
            </p>

            <div className="space-y-2 mb-6">
              {prettyViolations.length === 0 ? (
                <div className="text-[11px] text-white/50 italic bg-white/5 p-3 rounded-2xl border border-white/10 text-center">
                  Intervention required to sync clinical intent.
                </div>
              ) : (
                prettyViolations.map((v) => (
                  <div
                    key={v.key} // ✅ stable key
                    className={`p-3 rounded-2xl border bg-white/5 transition-all
                      ${mode === "SOFT" ? "border-amber-500/20" : "border-red-500/20"}
                    `}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[11px] font-black text-white uppercase tracking-wide">
                        {v.friendly}
                      </span>
                      <span className="text-[9px] font-mono text-white/30 uppercase">
                        {severityLabel(v.raw?.severity)}
                      </span>
                    </div>

                    {v.raw?.message && (
                      <div className="mt-1 text-[10px] font-mono text-white/50 leading-snug">
                        {v.raw.message}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            <button
              onClick={onOverride}
              className={`w-full py-3 rounded-2xl font-black text-xs uppercase tracking-[0.2em] transition-all shadow-xl hover:scale-[1.02] active:scale-[0.98]
                ${mode === "SOFT" ? "bg-amber-500 text-black" : "bg-white text-red-900"}
              `}
            >
              Authorize Manual Override
            </button>

            {lastHaltEvent?.time && (
              <p className="mt-3 text-[10px] text-white/30 font-mono uppercase text-center">
                System Halted:{" "}
                {new Date(lastHaltEvent.time).toLocaleTimeString()}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SentinelAlert;