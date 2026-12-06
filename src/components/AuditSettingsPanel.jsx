import React, { useState, useEffect } from 'react';

const HEALTH_URL = "http://localhost:8787/health";

const AuditPanel = ({
  onOverride,
  onRecalibrate,
  onExport,
  isHalted = false,
}) => {
  // FIX: previously hardcoded "99.8% Uptime" with no monitoring system
  // behind it anywhere in the codebase. This now reflects a real,
  // honest check against the server's actual /health endpoint — a
  // binary connected/unreachable status, not a fabricated percentage
  // nothing computes.
  const [serverStatus, setServerStatus] = useState('checking');

  useEffect(() => {
    let cancelled = false;

    const checkHealth = async () => {
      try {
        const res = await fetch(HEALTH_URL);
        if (!res.ok) {
          throw new Error(`Health check failed: ${res.status}`);
        }
        const data = await res.json();
        if (!cancelled) setServerStatus(data?.ok === true ? 'connected' : 'error');
      } catch {
        if (!cancelled) setServerStatus('unreachable');
      }
    };

    checkHealth();
    const interval = setInterval(checkHealth, 15000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  // REMOVED: "Data Sources: 4/4 Active" — no data-source registry exists
  // anywhere in this codebase to derive that number from. Removed rather
  // than replaced, since there's nothing real to show in its place yet.

  // NOTE: a "Pending Audits" metric was considered here, derived from
  // App.jsx's `allCases` state (e.g. status !== "Completed"). Omitted
  // deliberately — there is no settled definition anywhere in the
  // codebase of what "pending" means for a case (status vocabulary
  // includes values like "Flagged for Review" that a naive != Completed
  // check would misclassify alongside anything else non-Completed, e.g.
  // "Archived" or "Rejected" if those are ever added). Add this back only
  // once a real status taxonomy defines what counts as pending — one
  // honest metric beats two where one has ambiguous semantics.
  const statusMetrics = [
    {
      label: 'Governance Server',
      value:
        serverStatus === 'checking'
          ? 'Checking…'
          : serverStatus === 'connected'
          ? 'Connected'
          : serverStatus === 'error'
          ? 'Server Error'
          : 'Unreachable',
      color:
        serverStatus === 'connected'
          ? 'text-green-400'
          : serverStatus === 'checking'
          ? 'text-white/40'
          : 'text-red-400',
      icon:
        serverStatus === 'connected'
          ? "M5 13l4 4L19 7"
          : "M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z",
    },
  ];

  return (
    <div className="relative p-6 rounded-3xl 
                    bg-white/[0.03] backdrop-blur-lg border border-white/[0.1] shadow-xl 
                    flex items-center justify-between space-x-6">

      {/* --- Left Side: Action Buttons --- */}
      <div className="flex space-x-4">

        <button
          onClick={onOverride}
          disabled={!isHalted}
          className={`flex items-center gap-2 px-5 py-3 rounded-full 
                      text-white font-bold text-xs uppercase tracking-widest
                      transition-all duration-200 active:scale-95
                      ${isHalted
                        ? "bg-neon-blue hover:bg-neon-blue/80 shadow-lg shadow-neon-blue/30"
                        : "bg-white/5 text-white/20 border border-white/10 cursor-not-allowed"
                      }`}
          title={isHalted ? "Clear the current halt state through a manual override." : "System is not halted."}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
              d="M12 11c0-3.866-3.582-7-8-7v7c0 3.866 3.582 7 8 7s8-3.134 8-7V4c-4.418 0-8 3.134-8 7z" />
          </svg>
          Authorize Manual Override
        </button>

        <button
          onClick={onRecalibrate}
          className="flex items-center gap-2 px-5 py-3 rounded-full 
                     bg-white/5 hover:bg-white/10 text-white font-bold text-xs uppercase tracking-widest
                     transition-all duration-200 border border-white/10 active:scale-95"
          title="Force baseline sync and reduce reasoning friction."
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
              d="M4 4v6h6M20 20v-6h-6M5 19a9 9 0 0114-7l1 1M19 5a9 9 0 00-14 7l-1 1" />
          </svg>
          Recalibration Sync
        </button>

        <button
          onClick={onExport}
          className="flex items-center gap-2 px-5 py-3 rounded-full 
                     bg-white/5 hover:bg-white/10 text-white font-bold text-xs uppercase tracking-widest
                     transition-all duration-200 border border-white/10 active:scale-95"
          title="Generate the certificate / export report."
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
              d="M12 10v6m0 0l-3-3m3 3l3-3m5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          Export Report
        </button>
      </div>

      {/* --- Right Side: Status Metrics --- */}
      <div className="flex space-x-6 relative z-10">
        {statusMetrics.map((metric, index) => (
          <div key={index} className="text-right border-l border-white/10 pl-6">
            <p className="text-[10px] font-bold text-white/30 uppercase tracking-[0.2em]">{metric.label}</p>
            <div className="flex items-center justify-end mt-1">
              <span className={`text-lg font-black tracking-tight ${metric.color}`}>{metric.value}</span>
              <svg className={`w-4 h-4 ml-2 ${metric.color}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={metric.icon} />
              </svg>
            </div>
          </div>
        ))}
      </div>

      <div className="absolute inset-0 opacity-10 pointer-events-none">
        <div className="absolute inset-y-0 left-[35%] w-px bg-white/20"></div>
      </div>
    </div>
  );
};

export default AuditPanel;
