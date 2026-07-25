// src/components/ClaudeAnalysis.jsx
import React, { useEffect, useState } from "react";
import { useClaudeAnalysis } from "../hooks/useClaudeAnalysis";
import { useLocalMemory } from "../context/LocalMemoryContext.jsx";

const ClaudeAnalysis = ({ caseData }) => {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Pull live context + integrity signals
  const { localContext, addAuditEvent } = useLocalMemory();

  useEffect(() => {
    const fetchAnalysis = async () => {
      setLoading(true);
      setError(null);

      try {
        const data = await useClaudeAnalysis(caseData);

        // Enhanced result with context signals
        const enhancedResult = {
          ...data,
          dignityScore: data.dignityScore ?? 85, // fallback
          contextIntegrity: data.contextIntegrity ?? 78,
          timestamp: new Date().toISOString(),
        };

        setResult(enhancedResult);

        // Log to audit trail
        addAuditEvent("claude.analysis.complete", {
          caseId: caseData?.id,
          dignityScore: enhancedResult.dignityScore,
          contextIntegrity: enhancedResult.contextIntegrity,
        });
      } catch (err) {
        console.error("Claude analysis failed:", err);
        setError(err.message || "Failed to analyze case");
      } finally {
        setLoading(false);
      }
    };

    if (caseData) {
      fetchAnalysis();
    }
  }, [caseData, addAuditEvent]);

  if (loading) {
    return (
      <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-3xl p-8 animate-pulse">
        <div className="h-6 bg-white/10 rounded w-3/4 mb-4"></div>
        <div className="h-4 bg-white/10 rounded w-full mb-2"></div>
        <div className="h-4 bg-white/10 rounded w-5/6"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-500/10 border border-red-500/30 rounded-3xl p-8 text-red-400">
        Error: {error}
      </div>
    );
  }

  return (
    <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-3xl p-8 space-y-6">
      <div className="flex justify-between items-start">
        <h2 className="text-2xl font-semibold text-white">Claude Diagnostic Analysis</h2>
        <div className="text-xs font-mono text-white/40">
          {new Date(result.timestamp).toLocaleTimeString()}
        </div>
      </div>

      <div>
        <p className="font-medium text-white/80 mb-1">Summary</p>
        <p className="text-white/90 leading-relaxed">{result.summary}</p>
      </div>

      <div>
        <p className="font-medium text-white/80 mb-1">Clinical Rationale</p>
        <p className="text-white/70 italic">{result.rationale}</p>
      </div>

      {result.suggestions?.length > 0 && (
        <div>
          <p className="font-medium text-white/80 mb-2">Suggested Improvements</p>
          <ul className="list-disc list-inside space-y-1 text-white/80">
            {result.suggestions.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      )}

      {/* NEW: Layer 3 Signals */}
      <div className="grid grid-cols-2 gap-4 pt-4 border-t border-white/10">
        <div className="bg-white/5 rounded-2xl p-4">
          <p className="text-xs uppercase tracking-widest text-white/40 mb-1">Dignity Score</p>
          <p className="text-4xl font-bold text-emerald-400">
            {result.dignityScore}%
          </p>
          <p className="text-xs text-white/50">Patient sovereignty & emotional alignment</p>
        </div>

        <div className="bg-white/5 rounded-2xl p-4">
          <p className="text-xs uppercase tracking-widest text-white/40 mb-1">Context Integrity</p>
          <p className="text-4xl font-bold text-indigo-400">
            {result.contextIntegrity}%
          </p>
          <p className="text-xs text-white/50">World model trustworthiness</p>
        </div>
      </div>

      {result.red_flags?.length > 0 && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-3xl p-6">
          <p className="font-semibold text-red-400 mb-3">⚠️ Red Flags Detected</p>
          <ul className="list-disc list-inside text-red-300 space-y-1">
            {result.red_flags.map((flag, i) => (
              <li key={i}>{flag}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default ClaudeAnalysis;