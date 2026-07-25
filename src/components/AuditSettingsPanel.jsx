// src/components/AuditSettingsPanel.jsx
import React, { useState, useEffect } from 'react';

const AuditSettingsPanel = ({
  intent,
  policy,
  onUpdateIntent,
  onUpdatePolicy,
}) => {
  const [justSaved, setJustSaved] = useState(false);

  // Show brief "Saved" feedback whenever a setting changes
  useEffect(() => {
    if (justSaved) {
      const timer = setTimeout(() => setJustSaved(false), 1500);
      return () => clearTimeout(timer);
    }
  }, [justSaved]);

  const handleIntentChange = (updates) => {
    onUpdateIntent({ ...intent, ...updates });
    setJustSaved(true);
  };

  const handlePolicyChange = (updates) => {
    onUpdatePolicy({ ...policy, ...updates });
    setJustSaved(true);
  };

  return (
    <div className="p-6 rounded-3xl bg-white/[0.03] border border-white/10 backdrop-blur-xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-lg font-bold tracking-widest uppercase text-white">
            Audit System Settings
          </h2>
          <p className="text-xs text-white/40">
            Configure drift monitoring, policy enforcement, and human review triggers
          </p>
        </div>

        {/* Saved feedback */}
        {justSaved && (
          <div className="flex items-center gap-1.5 text-emerald-400 text-[10px] font-medium px-3 py-1 bg-emerald-900/30 rounded-full border border-emerald-400/30">
            <span className="text-xs">✓</span>
            SETTINGS SAVED
          </div>
        )}
      </div>

      {/* Intent & Human Oversight */}
      <div className="mb-8">
        <h3 className="text-[11px] font-semibold uppercase tracking-widest text-amber-400 mb-3">
          Intent & Human Oversight
        </h3>
        <div className="space-y-4 text-xs text-white/70">
          <label className="flex items-center justify-between gap-4">
            <span className="text-[11px] uppercase tracking-tight">
              Require Human Signoff for High-Risk
            </span>
            <input
              type="checkbox"
              className="h-4 w-4 accent-amber-500"
              checked={!!intent.requireHumanSignoffHighRisk}
              onChange={(e) => handleIntentChange({ requireHumanSignoffHighRisk: e.target.checked })}
            />
          </label>

          <label className="flex items-center justify-between gap-4">
            <span className="text-[11px] uppercase tracking-tight">
              Allow Autonomous High-Risk Actions
            </span>
            <input
              type="checkbox"
              className="h-4 w-4 accent-red-500"
              checked={!!intent.allowAutonomousHighRiskActions}
              onChange={(e) => handleIntentChange({ allowAutonomousHighRiskActions: e.target.checked })}
            />
          </label>

          {/* Updated to match governanceEngine keys */}
          <div className="flex items-center justify-between gap-4">
            <span className="text-[11px] uppercase tracking-tight">
              Critical Stability Threshold (0–100)
            </span>
            <input
              type="number"
              min={0}
              max={100}
              className="w-20 bg-black/40 border border-white/10 rounded-lg px-2 py-1 text-right text-[11px]"
              value={intent.stabilityCriticalThreshold ?? 60}
              onChange={(e) =>
                handleIntentChange({
                  stabilityCriticalThreshold: Number(e.target.value || 60),
                })
              }
            />
          </div>
        </div>
      </div>

      {/* Policy Enforcement */}
      <div className="mb-8">
        <h3 className="text-[11px] font-semibold uppercase tracking-widest text-sky-400 mb-3">
          Policy Enforcement
        </h3>
        <div className="space-y-4 text-xs text-white/70">
          <label className="flex items-center justify-between gap-4">
            <span className="text-[11px] uppercase tracking-tight">
              Block High-Severity Violations
            </span>
            <input
              type="checkbox"
              className="h-4 w-4 accent-red-500"
              checked={!!policy.blockOnHighSeverityViolations}
              onChange={(e) => handlePolicyChange({ blockOnHighSeverityViolations: e.target.checked })}
            />
          </label>

          <label className="flex items-center justify-between gap-4">
            <span className="text-[11px] uppercase tracking-tight">
              Log Medium-Severity Violations
            </span>
            <input
              type="checkbox"
              className="h-4 w-4 accent-amber-500"
              checked={!!policy.logOnMediumSeverityViolations}
              onChange={(e) => handlePolicyChange({ logOnMediumSeverityViolations: e.target.checked })}
            />
          </label>

          <label className="flex items-center justify-between gap-4">
            <span className="text-[11px] uppercase tracking-tight">
              Default Action (No Explicit Rule)
            </span>
            <select
              className="bg-black/40 border border-white/10 rounded-lg px-2 py-1 text-[11px]"
              value={policy.defaultAction ?? 'ALLOW'}
              onChange={(e) => handlePolicyChange({ defaultAction: e.target.value })}
            >
              <option value="ALLOW">ALLOW</option>
              <option value="LOG_ONLY">LOG ONLY</option>
              <option value="REQUIRE_HUMAN">REQUIRE HUMAN</option>
              <option value="HALT">HALT</option>
            </select>
          </label>
        </div>
      </div>

      {/* Footer note */}
      <div className="mt-6 text-[11px] text-white/35 border-t border-white/5 pt-4">
        Changes are applied instantly and affect runtime evaluation, drift detection, halts, and certificates for this case.
      </div>
    </div>
  );
};

export default AuditSettingsPanel;
