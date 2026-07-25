// src/utils/driftDetectionEngine.js

// Simple ledger for provenance snapshots
const auditMemoryLedger = [];

export const pushAuditLedgerEntry = (entry) => {
  const defaultEntry = {
    time: new Date().toISOString(),
    ...entry,
  };
  auditMemoryLedger.push(defaultEntry);
  return defaultEntry;
};

export const getAuditMemoryLedger = () => auditMemoryLedger;
