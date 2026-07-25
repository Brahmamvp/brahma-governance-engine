// src/App.jsx
import React, { useMemo, useState, useEffect } from 'react';

// --- Background Components ---
import ParticleBackground from './components/ParticleBackground';
import GradientOrb from './components/GradientOrb';
import AnimatedGradient from './components/AnimatedGradient';

// --- Dashboard Components ---
import Sidebar from './components/Sidebar';
import CaseSelector from './components/CaseSelector';
import ComplianceScore from './components/ComplianceScore';
import ScoreGauge from './components/ScoreGauge';
import AuditMetadata from './components/AuditMetadata';
import DecisionSummary from './components/DecisionSummary';
import AuditTrailViewer from './components/AuditTrailViewer';
import ComplianceChecklist from './components/ComplianceChecklist';
import AuditPanel from './components/AuditPanel';
import RawAuditDebugger from './components/RawAuditDebugger';
import AuditLogger from './components/AuditLogger';
import SentinelAlert from './components/SentinelAlert';
import ComplianceCertificate from './components/ComplianceCertificate';

// --- Governance & Analysis Components ---
import IntentManifest from './components/IntentManifest';
import AgentJobDescription from './components/AgentJobDescription';
import PolicyDriftTimeline from './components/PolicyDriftTimeline';
import ReasoningHeatmap from './components/ReasoningHeatmap';

// --- Settings Component ---
import AuditSettingsPanel from './components/AuditSettingsPanel';

import { DEFAULT_INTENT } from './utils/intentEngine';
import { DEFAULT_AGENT_POLICY } from './utils/agentPolicyEngine';

// --- Utility Components ---
import ContextViewer from './components/ContextViewer';
import { LocalMemoryProvider, useLocalMemory } from './context/LocalMemoryContext.jsx';

// --- Data Import (only used as initial fallback) ---
import { allCasesData as initialStaticCases, initialCaseData } from './data/mockCaseData';

const VIEWS = {
  DASHBOARD: 'Dashboard',
  ANALYTICS: 'Analytics',
  HISTORY: 'Audit History',
  AUDIT_DASHBOARD: 'Audit Dashboard',
  SETTINGS: 'Settings',
};

const storageKeyForCase = (caseId) => `brahma_trail_${caseId}`;
const storageKeyForCasesList = 'brahma_all_cases';

const safeParseJSON = (value, fallback) => {
  try {
    const parsed = JSON.parse(value);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
};

const loadPersistedTrail = (caseId, fallbackTrail = []) => {
  if (!caseId) return fallbackTrail;
  const raw = localStorage.getItem(storageKeyForCase(caseId));
  if (!raw) return fallbackTrail;
  const parsed = safeParseJSON(raw, fallbackTrail);
  return Array.isArray(parsed) ? parsed : fallbackTrail;
};

const persistTrail = (caseId, trail) => {
  if (!caseId) return;
  try {
    localStorage.setItem(storageKeyForCase(caseId), JSON.stringify(trail || []));
  } catch {
    console.error("Storage quota exceeded or unavailable.");
  }
};

const AppShell = () => {
  const { addAuditEvent } = useLocalMemory();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCertOpen, setIsCertOpen] = useState(false);

  // Governance & Intent state
  const [intent, setIntent] = useState(DEFAULT_INTENT);
  const [agentPolicy, setAgentPolicy] = useState(DEFAULT_AGENT_POLICY);
  const [lastProposedEvent, setLastProposedEvent] = useState(null);

  // Halt / latch state
  const [haltedRunIds, setHaltedRunIds] = useState(() => new Set());
  const [haltReasonsByRun, setHaltReasonsByRun] = useState({});

  // Ledger integrity visualization
  const [corruptIndex, setCorruptIndex] = useState(null);

  // === DYNAMIC CASES ===
  const [allCases, setAllCases] = useState(() => {
    const saved = localStorage.getItem(storageKeyForCasesList);
    return saved ? JSON.parse(saved) : initialStaticCases;
  });

  const [selectedCase, setSelectedCase] = useState(initialCaseData.caseName);

  // Current case data (hydrated with persisted trail)
  const [currentCaseData, setCurrentCaseData] = useState(() => {
    const base = initialStaticCases.find(c => c.caseName === initialCaseData.caseName) || initialCaseData;
    const hydratedTrail = loadPersistedTrail(base.caseId, base.auditTrail || []);
    return { ...base, auditTrail: hydratedTrail };
  });

  const [activeView, setActiveView] = useState(VIEWS.DASHBOARD);

  // Derived helpers
  const trail = currentCaseData?.auditTrail || [];
  const currentRunId = useMemo(() => trail[trail.length - 1]?.runId || 'run_live_alpha', [trail]);

  // Persist full cases list
  useEffect(() => {
    localStorage.setItem(storageKeyForCasesList, JSON.stringify(allCases));
  }, [allCases]);

  const isRunHalted = (runId) => haltedRunIds.has(runId);

  const latchHaltForRun = (runId, violations = []) => {
    setHaltedRunIds((prev) => new Set([...prev, runId]));
    setHaltReasonsByRun((prev) => ({ ...prev, [runId]: violations }));
  };

  const clearHaltForRun = (runId) => {
    setHaltedRunIds((prev) => {
      const next = new Set(prev);
      next.delete(runId);
      return next;
    });
    setHaltReasonsByRun((prev) => {
      const { [runId]: _, ...rest } = prev;
      return rest;
    });
  };

  const lastHaltEventForRun = useMemo(() => {
    const reversed = [...trail].reverse();
    return reversed.find(
      (e) =>
        e?.runId === currentRunId &&
        (e?.action === 'PROTOCOL_HALT_AND_ESCALATE' || e?.action === 'PROTOCOL_SOFT_HALT_AND_REVIEW')
    ) || null;
  }, [trail, currentRunId]);

  // === CREATE NEW CASE ===
  const createNewCase = (newCase) => {
    setAllCases((prev) => [...prev, newCase]);

    // Switch to the new case
    setSelectedCase(newCase.caseName);
    setCurrentCaseData({ ...newCase, auditTrail: [] });

    // Reset runtime state
    setLastProposedEvent(null);
    setHaltedRunIds(new Set());
    setHaltReasonsByRun({});
    setCorruptIndex(null);
  };

  // === DELETE CASE ===
  const deleteCase = (caseNameToDelete) => {
    if (allCases.length <= 1) return; // safety

    const remainingCases = allCases.filter((c) => c.caseName !== caseNameToDelete);
    setAllCases(remainingCases);

    // Switch to the first remaining case
    const nextCase = remainingCases[0];
    setSelectedCase(nextCase.caseName);

    const hydratedTrail = loadPersistedTrail(nextCase.caseId, nextCase.auditTrail || []);
    setCurrentCaseData({ ...nextCase, auditTrail: hydratedTrail });

    // Clean up runtime state
    setLastProposedEvent(null);
    setHaltedRunIds(new Set());
    setHaltReasonsByRun({});
    setCorruptIndex(null);
  };

  const handleCaseChange = (valueOrEvent) => {
    const newCaseName = typeof valueOrEvent === 'string' ? valueOrEvent : valueOrEvent?.target?.value;
    const base = allCases.find((c) => c.caseName === newCaseName);
    if (!base) return;

    const hydratedTrail = loadPersistedTrail(base.caseId, base.auditTrail || []);

    setSelectedCase(newCaseName);
    setCurrentCaseData({ ...base, auditTrail: hydratedTrail });

    // Clean up interface state on case swap
    setLastProposedEvent(null);
    setHaltedRunIds(new Set());
    setHaltReasonsByRun({});
    setCorruptIndex(null);

    // Optional: Reset governance to defaults when swapping cases
    setIntent(DEFAULT_INTENT);
    setAgentPolicy(DEFAULT_AGENT_POLICY);
  };

  const handleAppendEvent = (newEvent) => {
    setCurrentCaseData((prev) => {
      const updatedTrail = [...(prev.auditTrail || []), newEvent];
      const updatedData = { ...prev, auditTrail: updatedTrail };
      persistTrail(updatedData.caseId, updatedTrail);
      return updatedData;
    });

    addAuditEvent?.("case.audit.append", {
      id: newEvent?.id,
      action: newEvent?.action,
      actor: newEvent?.actor,
      runId: newEvent?.runId,
      stabilityIndex: newEvent?.stabilityIndex,
      contextIntegrityScore: newEvent?.contextIntegrityScore,
      authorityMode: newEvent?.governanceSummary?.authorityMode,
    });
  };

  const handleRecalibrate = () => {
    const recalibrateEvent = {
      id: `sys_recal_${Date.now()}`,
      time: new Date().toISOString(),
      actor: 'human',
      user: 'System Admin',
      action: 'AGENT_RECALIBRATION_SYNC',
      rationale: 'Forced baseline synchronization. Resetting agent parameters to zero-drift baseline.',
      compliance: 'pass',
      stabilityIndex: 100,
      runId: currentRunId,
      metadata: { recalibration: true },
    };
    handleAppendEvent(recalibrateEvent);
  };

  const simulateHumanOverride = () => {
    clearHaltForRun(currentRunId);
    const overrideEvent = {
      id: `evt_human_${Date.now()}`,
      time: new Date().toISOString(),
      actor: 'human',
      user: 'Medical Director',
      action: 'Clinical Intent Realignment',
      rationale: 'Reviewer manually verified trajectory. System latch cleared.',
      compliance: 'pass',
      stabilityIndex: 100,
      runId: currentRunId,
      metadata: { manual_override: true, auth_level: 'Level_4_Admin' },
    };
    handleAppendEvent(overrideEvent);
  };

  const renderMainContent = () => {
    const commonHeader = (title, sub) => (
      <div className="mb-8">
        <h1 className="text-xl font-bold tracking-widest uppercase text-white">{title}</h1>
        <p className="text-xs text-white/40 mt-1">{sub}</p>
      </div>
    );

    switch (activeView) {
      case VIEWS.HISTORY:
        return (
          <div className="w-full max-w-7xl mx-auto py-12">
            {commonHeader("Ledger History", "Immutable audit trail of all agent and human interactions.")}
            <AuditTrailViewer caseData={currentCaseData} />
            <RawAuditDebugger caseData={currentCaseData} />
          </div>
        );

      case VIEWS.ANALYTICS:
        return (
          <div className="w-full max-w-7xl mx-auto py-12">
            {commonHeader("Governance Analytics", "Drift detection and reasoning friction analysis.")}
            <PolicyDriftTimeline
              auditTrail={currentCaseData.auditTrail}
              intent={intent}
              policy={agentPolicy}
              onRecalibrate={handleRecalibrate}
              corruptIndex={corruptIndex}
            />
            <ReasoningHeatmap auditTrail={currentCaseData.auditTrail} intent={intent} policy={agentPolicy} />
          </div>
        );

      case VIEWS.SETTINGS:
        return (
          <div className="w-full max-w-5xl mx-auto py-12">
            <div className="flex justify-between items-end mb-10">
              {commonHeader("Audit System Settings", "Tune Brahma's enforcement layers and clinical intent.")}
              <div className="w-80">
                <CaseSelector
                  cases={allCases}
                  currentCaseName={selectedCase}
                  onCaseChange={handleCaseChange}
                  onCreateNewCase={createNewCase}
                  onDeleteCase={deleteCase}
                />
              </div>
            </div>
            <AuditSettingsPanel intent={intent} policy={agentPolicy} onUpdateIntent={setIntent} onUpdatePolicy={setAgentPolicy} />
          </div>
        );

      case VIEWS.DASHBOARD:
      default:
        return (
          <div className="w-full max-w-7xl mx-auto py-12">
            <div className="mb-6 flex flex-col md:flex-row gap-4 items-end justify-between">
              <div className="w-full md:w-2/3">
                <CaseSelector
                  cases={allCases}
                  currentCaseName={selectedCase}
                  onCaseChange={handleCaseChange}
                  onCreateNewCase={createNewCase}
                  onDeleteCase={deleteCase}
                />
              </div>
            </div>

            <AgentJobDescription policy={agentPolicy} setPolicy={setAgentPolicy} previewEvent={lastProposedEvent} />
            <IntentManifest caseData={currentCaseData} intent={intent} setIntent={setIntent} />

            <div className="grid grid-cols-1 gap-6 mb-8">
              <PolicyDriftTimeline
                auditTrail={currentCaseData.auditTrail}
                intent={intent}
                policy={agentPolicy}
                onRecalibrate={handleRecalibrate}
                corruptIndex={corruptIndex}
              />
              <ReasoningHeatmap auditTrail={currentCaseData.auditTrail} intent={intent} policy={agentPolicy} />
            </div>

            <div className="mb-8">
              <AuditLogger
                caseData={currentCaseData}
                onAppendEvent={handleAppendEvent}
                intent={intent}
                agentPolicy={agentPolicy}
                onProposedEvent={setLastProposedEvent}
                isHalted={isRunHalted}
                onHalt={latchHaltForRun}
                setCorruptIndex={setCorruptIndex}
              />
            </div>

            <div className="mb-8">
              <AuditPanel onRunAudit={simulateHumanOverride} onExport={() => setIsCertOpen(true)} />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 mb-8 text-white">
              <div className="md:col-span-4 flex flex-col space-y-6">
                <ComplianceScore caseData={currentCaseData} />
                <ScoreGauge auditTrail={currentCaseData.auditTrail} />
              </div>
              <div className="md:col-span-8 flex flex-col space-y-6">
                <DecisionSummary caseData={currentCaseData} />
                <AuditMetadata caseData={currentCaseData} />
              </div>
            </div>

            <AuditTrailViewer caseData={currentCaseData} />
            <ComplianceChecklist caseData={currentCaseData} />
            <div className="mt-10"><RawAuditDebugger caseData={currentCaseData} /></div>
          </div>
        );
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-gray-950 text-white font-sans">
      <AnimatedGradient />
      <ParticleBackground />
      <GradientOrb />

      <Sidebar onOpenContext={() => setIsModalOpen(true)} activeView={activeView} setActiveView={setActiveView} />

      <div className="relative z-10 min-h-screen flex flex-col p-8 pl-32 overflow-y-auto">
        {renderMainContent()}
      </div>

      <SentinelAlert
        isHalted={isRunHalted(currentRunId)}
        violations={haltReasonsByRun[currentRunId]}
        onOverride={simulateHumanOverride}
        lastHaltEvent={lastHaltEventForRun}
      />

      {isCertOpen && (
        <ComplianceCertificate
          caseData={currentCaseData}
          intent={intent}
          policy={agentPolicy}
          onClose={() => setIsCertOpen(false)}
        />
      )}

      <ContextViewer isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Full Case Context">
        <div className="p-4 text-center text-white">
          <p className="text-white/80 font-medium tracking-wide">Patient: {currentCaseData.patientName}</p>
          <p className="mt-1 text-xs text-white/40 font-mono uppercase">ID: {currentCaseData.caseId}</p>
          <div className="mt-6 p-10 bg-white/5 rounded-2xl border border-white/10 italic text-white/30 text-sm">
            [Sovereign Medical Data Stream Active]
          </div>
        </div>
      </ContextViewer>
    </div>
  );
};

const App = () => {
  return (
    <LocalMemoryProvider>
      <AppShell />
    </LocalMemoryProvider>
  );
};

export default App;