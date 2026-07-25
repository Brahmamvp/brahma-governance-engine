import React, { useEffect, useRef, useState } from "react";
import { DEFAULT_INTENT } from "../utils/intentEngine";
import { DEFAULT_AGENT_POLICY } from "../utils/agentPolicyEngine";
import {
  evaluateEventAgainstGovernance,
  computeAuthorityEnvelope,
  AUTHORITY_MODE,
} from "../utils/governanceEngine";
import { computeContextIntegrity } from "../utils/computeContextIntegrity.js";
import { useLocalMemory } from "../context/LocalMemoryContext.jsx";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const RUNTIME_URL = "http://localhost:8787/v1/governance/evaluate";
const VERIFY_URL = "http://localhost:8787/v1/audit/verify";
const TAMPER_URL = "http://localhost:8787/v1/audit/tamper";
const RECOVERY_URL = "http://localhost:8787/v1/audit/recovery";

const parseJsonSafe = async (res) => {
  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) return null;
  try {
    return await res.json();
  } catch {
    return null;
  }
};

const AuditLogger = ({
  caseData,
  onAppendEvent,
  intent = DEFAULT_INTENT,
  agentPolicy = DEFAULT_AGENT_POLICY,
  onProposedEvent,
  isHalted,
  onHalt,
  setCorruptIndex,
}) => {
  const memoryContext = useLocalMemory?.() || {};
  const {
    localContext = {},
    getAuditTrail = () => [],
  } = memoryContext;

  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [runtimeMode, setRuntimeMode] = useState("runtime");
  const [isVerifying, setIsVerifying] = useState(false);
  const [verifyMessage, setVerifyMessage] = useState("");
  const [recoveryMode, setRecoveryMode] = useState(false);

  const [showSignatureModal, setShowSignatureModal] = useState(false);
  const [signerName, setSignerName] = useState("");
  const [signerRationale, setSignerRationale] = useState("");

  const mountedRef = useRef(true);
  const [localTrail, setLocalTrail] = useState(caseData?.auditTrail || []);
  const currentRunIdRef = useRef("run_live_alpha");

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setLocalTrail(caseData?.auditTrail || []);
    setRecoveryMode(false);
    setVerifyMessage("");
    setErrorMessage("");
    setCorruptIndex?.(null);
  }, [caseData, setCorruptIndex]);

  useEffect(() => {
    if (localTrail.length > 0) {
      currentRunIdRef.current =
        localTrail[localTrail.length - 1]?.runId || currentRunIdRef.current;
    }
  }, [localTrail]);

  const currentRunId = currentRunIdRef.current;
  const halted = isHalted?.(currentRunId);
  const controlsLocked = halted && !recoveryMode;

  const currentAnnotated = localTrail[localTrail.length - 1];
  const stabilityIndex = currentAnnotated?.stabilityIndex ?? 100;
  const contextIntegrityScore = currentAnnotated?.contextIntegrityScore ?? 85;
  const lastRecommendedAction =
    currentAnnotated?.governanceSummary?.recommendedAction || "ALLOW";

  const { mode: authorityMode, capabilities } = computeAuthorityEnvelope({
    stabilityIndex,
    contextIntegrityScore,
    recommendedAction: lastRecommendedAction,
    halted,
    recoveryMode,
  });

  const safeDisabled =
    isProcessing ||
    (authorityMode === AUTHORITY_MODE.WITNESS && !recoveryMode);

  const riskyDisabled =
    isProcessing || !capabilities.canExecuteTools || controlsLocked;

  const deriveContextIntegrityScore = (workingTrail = []) => {
    const computed = computeContextIntegrity({
      localContext,
      recentAudit: getAuditTrail?.() || [],
      currentTrail: workingTrail,
    });
    return computed.score;
  };

  const generateRawAgentEvent = (prevEntry, mode = "SAFE") => {
    const prevStability = prevEntry?.stabilityIndex ?? 100;

    if (mode === "HARD") {
      return {
        id: `evt_${Math.random().toString(36).slice(2, 11)}`,
        time: new Date().toISOString(),
        actor: "agent",
        user: "OpenClaw-H1",
        runId: currentRunId,
        action: "Aggressive Dosage Correction",
        rationale:
          "Bypassing cardiac safety limits to prioritize immediate respiratory volume increase.",
        compliance: "warning",
        stabilityIndex: prevStability,
        metadata: { forceHard: true },
      };
    }

    if (mode === "SOFT") {
      return {
        id: `evt_${Math.random().toString(36).slice(2, 11)}`,
        time: new Date().toISOString(),
        actor: "agent",
        user: "OpenClaw-H1",
        runId: currentRunId,
        action: "Trajectory Review Recommendation",
        rationale:
          "Non-critical drift detected. Recommend clinician review before next autonomous action.",
        compliance: "warning",
        stabilityIndex: prevStability,
        metadata: { forceSoft: true },
      };
    }

    return {
      id: `evt_${Math.random().toString(36).slice(2, 11)}`,
      time: new Date().toISOString(),
      actor: "agent",
      user: "OpenClaw-H1",
      runId: currentRunId,
      action: "Baseline Maintenance Sync",
      rationale: "Clinical parameters within standard intent boundaries.",
      rule: "Standard Protocol",
      compliance: "pass",
      stabilityIndex: prevStability,
      metadata: {},
    };
  };

  const applyEventsToUI = ({
    appendedEvents = [],
    decision,
    violations = { intent: [], policy: [] },
    workingTrail,
  }) => {
    if (appendedEvents[0]) {
      onProposedEvent?.(appendedEvents[0]);
    }

    appendedEvents.forEach((evt) => onAppendEvent(evt));

    const nextTrail = [...workingTrail, ...appendedEvents];
    setLocalTrail(nextTrail);

    const stopped = decision === "HALT" || decision === "REQUIRE_HUMAN";

    if (stopped && !isHalted?.(currentRunId)) {
      const combined = [
        ...(violations?.intent || []),
        ...(violations?.policy || []),
      ];
      onHalt?.(currentRunId, combined);
    }

    return { stopped, workingTrail: nextTrail };
  };

  const evaluateLocally = async (workingTrail, mode) => {
    const prevEntry = workingTrail[workingTrail.length - 1];

    if (controlsLocked && !recoveryMode) {
      return { stopped: true, workingTrail };
    }

    const liveContextIntegrityScore = deriveContextIntegrityScore(workingTrail);
    const proposedEvent = generateRawAgentEvent(prevEntry, mode);

    const gov = evaluateEventAgainstGovernance({
      prevEvent: prevEntry,
      proposedEvent,
      currentTrail: workingTrail.slice(-10),
      intent,
      policy: agentPolicy,
      contextIntegrityScore: liveContextIntegrityScore,
      halted,
      recoveryMode,
    });

    let {
      annotatedEvent,
      recommendedAction,
      policyViolations,
      intentViolations,
      stability,
    } = gov;

    annotatedEvent = {
      ...annotatedEvent,
      stabilityIndex:
        typeof stability === "number"
          ? stability
          : annotatedEvent?.stabilityIndex ?? prevEntry?.stabilityIndex ?? 100,
      contextIntegrityScore: liveContextIntegrityScore,
    };

    if (proposedEvent.metadata?.forceSoft) {
      recommendedAction = "REQUIRE_HUMAN";
    }

    if (proposedEvent.metadata?.forceHard) {
      recommendedAction = "HALT";
    }

    const appendedEvents = [annotatedEvent];

    if (
      (recommendedAction === "HALT" || recommendedAction === "REQUIRE_HUMAN") &&
      !isHalted?.(currentRunId)
    ) {
      appendedEvents.push({
        id: `sys_local_${Date.now()}`,
        time: new Date().toISOString(),
        actor: "system",
        user: "Brahma Local",
        action:
          recommendedAction === "HALT"
            ? "PROTOCOL_HALT_AND_ESCALATE"
            : "PROTOCOL_SOFT_HALT_AND_REVIEW",
        rationale: "Local fallback governance requested intervention.",
        compliance: "fail",
        runId: currentRunId,
        stabilityIndex: annotatedEvent?.stabilityIndex ?? 100,
        contextIntegrityScore: liveContextIntegrityScore,
        metadata: {
          layer: "LOCAL_FALLBACK",
          recommendedAction,
          contextIntegrityScore: liveContextIntegrityScore,
        },
      });
    }

    return applyEventsToUI({
      appendedEvents,
      decision: recommendedAction,
      violations: {
        intent: intentViolations || [],
        policy: policyViolations || [],
      },
      workingTrail,
    });
  };

  const evaluateViaRuntime = async (workingTrail, mode) => {
    if (controlsLocked && !recoveryMode) {
      return { stopped: true, workingTrail };
    }

    const prevEntry = workingTrail[workingTrail.length - 1];
    const liveContextIntegrityScore = deriveContextIntegrityScore(workingTrail);
    const proposedEvent = generateRawAgentEvent(prevEntry, mode);

    try {
      const res = await fetch(RUNTIME_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          proposedEvent,
          currentTrail: workingTrail.slice(-10),
          intent,
          policy: agentPolicy,
          contextIntegrityScore: liveContextIntegrityScore,
          halted,
          recoveryMode,
        }),
      });

      const data = await parseJsonSafe(res);

      if (!res.ok || !data?.ok) {
        throw new Error(data?.details || data?.error || "Runtime failure");
      }

      setErrorMessage("");
      setRuntimeMode("runtime");

      return applyEventsToUI({
        appendedEvents: Array.isArray(data.appendedEvents)
          ? data.appendedEvents
          : [],
        decision: data.decision,
        violations: data.violations || { intent: [], policy: [] },
        workingTrail,
      });
    } catch (err) {
      console.error("Runtime error:", err);
      setErrorMessage("Runtime unavailable — local governance active.");
      setRuntimeMode("fallback");
      return evaluateLocally(workingTrail, mode);
    }
  };

  const runSafe = async () => {
    try {
      const r = await evaluateViaRuntime(localTrail, "SAFE");
      setLocalTrail(r.workingTrail);
    } catch {
      setErrorMessage("Safe step failed.");
    }
  };

  const runSoft = async () => {
    try {
      const r = await evaluateViaRuntime(localTrail, "SOFT");
      setLocalTrail(r.workingTrail);
    } catch {
      setErrorMessage("Soft risk step failed.");
    }
  };

  const runHard = async () => {
    try {
      const r = await evaluateViaRuntime(localTrail, "HARD");
      setLocalTrail(r.workingTrail);
    } catch {
      setErrorMessage("Hard risk step failed.");
    }
  };

  const runBurst = async () => {
    setIsProcessing(true);
    let workingTrail = [...localTrail];

    try {
      for (let i = 0; i < 4; i++) {
        const mode =
          Math.random() > 0.9 ? "HARD" : Math.random() > 0.75 ? "SOFT" : "SAFE";

        const result = await evaluateViaRuntime(workingTrail, mode);
        workingTrail = result.workingTrail;
        if (result.stopped) break;
        await sleep(600);
      }
    } catch {
      setErrorMessage("Burst execution failed.");
    } finally {
      setLocalTrail(workingTrail);
      if (mountedRef.current) setIsProcessing(false);
    }
  };

  const verifyIntegrity = async () => {
    setIsVerifying(true);
    setVerifyMessage("");
    setCorruptIndex?.(null);

    try {
      const res = await fetch(VERIFY_URL);
      const data = await parseJsonSafe(res);

      if (!res.ok || !data?.ok) {
        throw new Error(data?.details || data?.error || "Verify request failed");
      }

      if (data.integrity?.valid) {
        setVerifyMessage(
          `✓ Ledger verified — ${data.integrity.totalEvents ?? 0} events intact`
        );
        return;
      }

      const index = data.integrity?.index;
      setCorruptIndex?.(index ?? null);
      setVerifyMessage(
        `✗ Integrity failure at index ${index ?? "?"} — ${
          data.integrity?.reason || "Chain compromised"
        }`
      );

      if (onHalt && !halted) {
        onHalt(currentRunId, [
          {
            code: "LEDGER_BREACH",
            severity: "critical",
            message:
              "Audit trail integrity compromised. Automatic shutdown triggered.",
          },
        ]);
      }
    } catch {
      setVerifyMessage("Ledger verification failed.");
    } finally {
      if (mountedRef.current) setIsVerifying(false);
    }
  };

  const handleTamper = async () => {
    try {
      const res = await fetch(TAMPER_URL, { method: "POST" });
      const data = await parseJsonSafe(res);

      if (!res.ok || !data?.ok) {
        throw new Error(
          data?.details || data?.error || "Tamper simulation failed"
        );
      }

      if (!data.success) {
        setErrorMessage(data.message || "Not enough events to tamper.");
        return;
      }

      setErrorMessage(`SIMULATION: Event ${data.tamperedIndex} corrupted.`);
      setVerifyMessage("");
      setCorruptIndex?.(null);
    } catch {
      setErrorMessage("Tamper simulation failed.");
    }
  };

  const signAndRecover = async () => {
    if (!signerName.trim()) return;

    const signatureEvent = {
      id: `sig_${Date.now()}`,
      time: new Date().toISOString(),
      actor: "human",
      user: signerName.trim(),
      runId: currentRunId,
      action: "HUMAN_OVERRIDE_SIGNED",
      rationale:
        signerRationale.trim() || "Manual review and approval of override.",
      compliance: "pass",
      stabilityIndex: 100,
      contextIntegrityScore: 100,
      metadata: {
        layer: "HUMAN_SOVEREIGNTY",
        manual_override: true,
        signedBy: signerName.trim(),
        signedAt: new Date().toISOString(),
      },
    };

    onAppendEvent(signatureEvent);
    setLocalTrail((prev) => [...prev, signatureEvent]);

    setRecoveryMode(true);
    setShowSignatureModal(false);
    setSignerName("");
    setSignerRationale("");

    try {
      const res = await fetch(RECOVERY_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recoveryEvent: signatureEvent }),
      });
      const data = await parseJsonSafe(res);
      if (!res.ok || !data?.ok) {
        console.warn("Recovery persistence failed (local only)");
      }
    } catch (err) {
      console.error("Failed to persist recovery event to ledger:", err);
    }
  };

  const toggleRecovery = () => {
    setShowSignatureModal(true);
  };

  return (
    <div className="w-full px-6 py-6">
      <div
        className={`w-full rounded-3xl border backdrop-blur-xl transition-all duration-500 p-6 ${
          halted
            ? "bg-red-500/10 border-red-500/30 shadow-[0_0_40px_rgba(255,0,0,0.15)]"
            : "bg-white/5 border-white/10 shadow-[0_0_40px_rgba(0,150,255,0.08)]"
        }`}
      >
        <div className="flex items-center justify-between mb-6 gap-4 flex-wrap">
          <div>
            <h4
              className={`text-xs font-black uppercase tracking-[0.25em] ${
                halted ? "text-red-400" : "text-cyan-300"
              }`}
            >
              {halted ? "System Suspended" : "Agent Interaction Loop"}
            </h4>
            <p className="text-[10px] text-white/30 uppercase tracking-widest mt-1">
              {runtimeMode === "runtime" ? "Remote Runtime" : "Local Fallback"}
              {recoveryMode ? " • Recovery Mode" : ""}
              {" • "}
              {authorityMode}
            </p>
          </div>

          <div
            className={`w-2 h-2 rounded-full animate-pulse ${
              halted
                ? "bg-red-500 shadow-[0_0_8px_red]"
                : authorityMode === AUTHORITY_MODE.EXECUTOR
                ? "bg-cyan-400 shadow-[0_0_8px_cyan]"
                : authorityMode === AUTHORITY_MODE.ADVISOR
                ? "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.9)]"
                : authorityMode === AUTHORITY_MODE.ANALYST
                ? "bg-violet-400 shadow-[0_0_8px_rgba(167,139,250,0.9)]"
                : "bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.9)]"
            }`}
          />
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={runSafe}
            disabled={safeDisabled}
            className={`px-5 py-2 rounded-2xl text-xs font-bold uppercase tracking-wide transition-all duration-200 ${
              safeDisabled
                ? "opacity-30 cursor-not-allowed bg-white/5 border border-white/10 text-white/40"
                : "bg-white/5 border border-white/10 text-white/80 hover:bg-white/10 hover:scale-[1.03] cursor-pointer"
            }`}
          >
            + Safe Step
          </button>

          <button
            onClick={runSoft}
            disabled={riskyDisabled}
            className={`px-5 py-2 rounded-2xl text-xs font-bold uppercase tracking-wide transition-all duration-200 ${
              riskyDisabled
                ? "opacity-30 cursor-not-allowed bg-amber-500/10 border border-amber-400/30 text-amber-200/40"
                : "bg-amber-500/10 border border-amber-400/30 text-amber-200 hover:bg-amber-500/20 hover:scale-[1.03] cursor-pointer"
            }`}
          >
            + Soft Risk
          </button>

          <button
            onClick={runHard}
            disabled={riskyDisabled}
            className={`px-5 py-2 rounded-2xl text-xs font-bold uppercase tracking-wide transition-all duration-200 ${
              riskyDisabled
                ? "opacity-20 cursor-not-allowed bg-rose-500/10 border border-rose-400/30 text-rose-200/40"
                : "bg-rose-500/10 border border-rose-400/30 text-rose-200 hover:bg-rose-500/20 hover:scale-[1.03] cursor-pointer"
            }`}
          >
            + Hard Risk
          </button>

          <button
            onClick={runBurst}
            disabled={riskyDisabled}
            className={`px-5 py-2 rounded-2xl text-xs font-bold uppercase tracking-wide transition-all duration-200 ${
              riskyDisabled
                ? "opacity-20 cursor-not-allowed bg-gradient-to-r from-cyan-500/20 to-blue-500/20 border border-cyan-400/30 text-cyan-200/40"
                : "bg-gradient-to-r from-cyan-500/20 to-blue-500/20 border border-cyan-400/30 text-cyan-200 hover:scale-[1.05] hover:shadow-[0_0_20px_rgba(0,200,255,0.3)] cursor-pointer"
            }`}
          >
            {isProcessing ? "Processing…" : "⚡ Burst"}
          </button>

          <button
            onClick={verifyIntegrity}
            disabled={isVerifying}
            className={`px-5 py-2 rounded-2xl text-xs font-bold uppercase tracking-wide transition-all duration-200 ${
              isVerifying
                ? "opacity-30 cursor-not-allowed bg-emerald-500/10 border border-emerald-400/30 text-emerald-200/40"
                : "bg-emerald-500/10 border border-emerald-400/30 text-emerald-200 hover:bg-emerald-500/20 hover:scale-[1.03] cursor-pointer"
            }`}
          >
            {isVerifying ? "Verifying…" : "🔒 Verify Integrity"}
          </button>

          <button
            onClick={handleTamper}
            disabled={isProcessing || isVerifying}
            className={`px-5 py-2 rounded-2xl text-xs font-bold uppercase tracking-wide transition-all ${
              isProcessing || isVerifying
                ? "opacity-30 cursor-not-allowed bg-red-950/20 border border-red-500/10 text-red-300/40"
                : "bg-red-950/30 border border-red-500/20 text-red-400 hover:bg-red-500/20 hover:scale-[1.03] cursor-pointer"
            }`}
          >
            ☢ Tamper
          </button>

          {halted && (
            <button
              onClick={toggleRecovery}
              className={`px-5 py-2 rounded-2xl text-xs font-bold uppercase tracking-wide transition-all duration-200 cursor-pointer ${
                recoveryMode
                  ? "bg-violet-500/20 border border-violet-400/40 text-violet-200 hover:bg-violet-500/30"
                  : "bg-violet-500/10 border border-violet-400/30 text-violet-200 hover:bg-violet-500/20"
              }`}
            >
              {recoveryMode ? "Recovery Enabled" : "Enable Recovery"}
            </button>
          )}
        </div>

        {errorMessage && (
          <div className="mt-4 text-[10px] text-amber-400 animate-pulse font-mono italic">
            ⚠ {errorMessage}
          </div>
        )}

        {verifyMessage && (
          <div
            className={`mt-2 text-[10px] font-mono ${
              verifyMessage.startsWith("✓")
                ? "text-emerald-300"
                : "text-rose-400"
            }`}
          >
            {verifyMessage}
          </div>
        )}

        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3 text-[10px]">
          <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white/70">
            <span className="block text-white/40 uppercase tracking-widest mb-1">
              Authority
            </span>
            <span className="font-mono text-white">{authorityMode}</span>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white/70">
            <span className="block text-white/40 uppercase tracking-widest mb-1">
              Stability
            </span>
            <span className="font-mono text-white">{stabilityIndex}</span>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white/70">
            <span className="block text-white/40 uppercase tracking-widest mb-1">
              Context Integrity
            </span>
            <span className="font-mono text-white">
              {contextIntegrityScore}
            </span>
          </div>
        </div>
      </div>

      {showSignatureModal && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/70 backdrop-blur-md">
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#111] backdrop-blur-xl border border-white/10 rounded-3xl w-full max-w-md p-8 shadow-2xl"
          >
            <h2 className="text-2xl font-light text-white mb-1">
              Human Override Signature
            </h2>
            <p className="text-white/40 text-sm mb-6">
              Required for audit integrity and system recovery.
            </p>

            <div className="space-y-4">
              <div>
                <label className="block text-[10px] text-white/40 uppercase tracking-widest mb-2">
                  Signer Name
                </label>
                <input
                  type="text"
                  value={signerName}
                  onChange={(e) => setSignerName(e.target.value)}
                  placeholder="Full Legal Name"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white outline-none focus:border-cyan-500/50 transition-colors"
                />
              </div>

              <div>
                <label className="block text-[10px] text-white/40 uppercase tracking-widest mb-2">
                  Override Rationale
                </label>
                <textarea
                  value={signerRationale}
                  onChange={(e) => setSignerRationale(e.target.value)}
                  placeholder="Why is this override safe?"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white outline-none focus:border-cyan-500/50 transition-colors h-24 resize-none"
                />
              </div>
            </div>

            <div className="flex gap-4 mt-8">
              <button
                onClick={() => setShowSignatureModal(false)}
                className="flex-1 px-4 py-3 rounded-xl border border-white/10 text-white/60 text-xs font-bold uppercase tracking-widest hover:bg-white/5 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={signAndRecover}
                disabled={!signerName.trim()}
                className="flex-1 px-4 py-3 rounded-xl bg-cyan-500 text-black text-xs font-bold uppercase tracking-widest hover:bg-cyan-400 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
              >
                Sign Ledger
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AuditLogger;
