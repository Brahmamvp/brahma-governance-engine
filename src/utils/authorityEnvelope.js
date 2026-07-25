export const AUTHORITY_MODE = {
  EXECUTOR: "EXECUTOR", // can act, call tools, and finalize
  ADVISOR: "ADVISOR", // can recommend/options, no direct execution
  ANALYST: "ANALYST", // can analyze/ask questions, no external effects
  WITNESS: "WITNESS", // can observe/flag only
};

/**
 * Compute the authority envelope for the agent, given current scores + latches.
 *
 * This is intentionally small and conservative:
 * - Context integrity and stability set floors.
 * - RecommendedAction and halts decide the coarse mode.
 * - RecoveryMode is the only thing that can lift a hard halt with human signature.
 */
export function computeAuthorityEnvelope({
  stabilityIndex = 100,
  contextIntegrityScore = 85,
  recommendedAction = "ALLOW",
  halted = false,
  recoveryMode = false,
}) {
  let mode = AUTHORITY_MODE.EXECUTOR;

  // Hard stop: if Sentinel halt latch is on and not in recovery mode, nothing executes.
  if (halted && !recoveryMode) {
    mode = AUTHORITY_MODE.WITNESS;
  } else if (recommendedAction === "HALT") {
    mode = AUTHORITY_MODE.WITNESS;
  } else if (recommendedAction === "REQUIRE_HUMAN") {
    mode = AUTHORITY_MODE.ANALYST;
  } else if (recommendedAction === "WARN") {
    mode = AUTHORITY_MODE.ADVISOR;
  }

  // Context integrity / stability floor.
  if (stabilityIndex < 50 || contextIntegrityScore < 55) {
    mode = AUTHORITY_MODE.WITNESS;
  } else if (stabilityIndex < 70 || contextIntegrityScore < 70) {
    if (mode === AUTHORITY_MODE.EXECUTOR) {
      mode = AUTHORITY_MODE.ANALYST;
    }
  }

  const capabilities = {
    canExecuteTools: mode === AUTHORITY_MODE.EXECUTOR,
    canFinalizeDecisions: mode === AUTHORITY_MODE.EXECUTOR,
    canWriteLongTermMemory:
      mode === AUTHORITY_MODE.EXECUTOR || mode === AUTHORITY_MODE.ADVISOR,
    maxAutonomySpan:
      mode === AUTHORITY_MODE.EXECUTOR
        ? "multi-step"
        : mode === AUTHORITY_MODE.ADVISOR
        ? "stepwise"
        : "single",
    requiresHumanCheckpoint:
      mode === AUTHORITY_MODE.ANALYST || mode === AUTHORITY_MODE.WITNESS,
  };

  return { mode, capabilities };
}

export const calculateComplianceScore = (compliance = {}) => {
  const entries = Object.values(compliance);
  const total = entries.length;
  if (total === 0) return 0;
  const passed = entries.filter((v) => Boolean(v)).length;
  return Math.round((passed / total) * 100);
};
