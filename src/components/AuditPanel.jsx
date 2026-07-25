import React from 'react';

const AuditPanel = ({
  onOverride,          // formerly onRunAudit
  onRecalibrate,       // new (optional but recommended)
  onExport,
  isHalted = false,    // new: lets UI enforce Sheriff semantics
}) => {
  // 2026 status metrics (static demo metrics for now)
  const statusMetrics = [
    { label: 'Data Sources', value: '4/4 Active', color: 'text-green-400', icon: "M5 13l4 4L19 7" },
    { label: 'Pending Audits', value: '3 Cases', color: 'text-yellow-400', icon: "M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" },
    { label: 'API Health', value: '99.8% Uptime', color: 'text-green-400', icon: "M9 12l2 2 4-4m5.636-4.364a9 9 0 010 12.728l-4.243-4.242-4.242 4.242-4.243-4.242-4.243 4.242a9 9 0 0112.728 0z" },
  ];

  return (
    <div className="relative p-6 rounded-3xl 
                    bg-white/[0.03] backdrop-blur-lg border border-white/[0.1] shadow-xl 
                    flex items-center justify-between space-x-6">

      {/* --- Left Side: Action Buttons --- */}
      <div className="flex space-x-4">

        {/* ✅ Manual Override should only be available when halted */}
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
          title={isHalted ? "Clear the Sheriff latch with documented human intervention." : "System is not halted."}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
              d="M12 11c0-3.866-3.582-7-8-7v7c0 3.866 3.582 7 8 7s8-3.134 8-7V4c-4.418 0-8 3.134-8 7z" />
          </svg>
          Authorize Manual Override
        </button>

        {/* ✅ Recalibration is always allowed (it does not clear latch by itself) */}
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