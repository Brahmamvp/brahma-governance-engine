// src/hooks/useAuditTrail.js
import { openDB } from 'idb';

/**
 * IndexedDB setup for immutable audit trail
 * (replaces localStorage while keeping the exact same public API)
 */
const DB_NAME = 'brahma-audit';
const STORE_NAME = 'auditTrail';
const DB_VERSION = 2; // bump if you add new indexes later

const getDB = async () => {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('patientId', 'patientId');
        store.createIndex('time', 'time');
        store.createIndex('runId', 'runId');
      }
    },
  });
};

/**
 * Get storage key for legacy localStorage migration (one-time only)
 */
const getLegacyKey = (patientId) => `audit_trail_${patientId}`;

/**
 * One-time migration from old localStorage to IndexedDB
 */
const migrateFromLocalStorage = async (patientId) => {
  const legacyKey = getLegacyKey(patientId);
  const raw = localStorage.getItem(legacyKey);
  if (!raw) return;

  try {
    const oldTrail = JSON.parse(raw);
    const db = await getDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);

    for (const entry of oldTrail) {
      // Ensure it has the enriched shape
      const enriched = {
        ...entry,
        patientId,
        id: entry.id || crypto.randomUUID(),
      };
      await store.put(enriched);
    }

    localStorage.removeItem(legacyKey); // clean up
    console.log(`[useAuditTrail] Migrated ${oldTrail.length} legacy events for ${patientId}`);
  } catch (e) {
    console.warn('Migration failed (non-critical)', e);
  }
};

/**
 * Fetch the current audit trail for a given patient/case.
 */
export const getAuditTrail = async (patientId) => {
  await migrateFromLocalStorage(patientId); // one-time safety net

  const db = await getDB();
  const tx = db.transaction(STORE_NAME, 'readonly');
  const store = tx.objectStore(STORE_NAME);
  const index = store.index('patientId');

  return await index.getAll(patientId);
};

/**
 * Append a new entry to the patient's audit trail (immutable).
 */
export const addAuditEntry = async (patientId, entry) => {
  const db = await getDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  const store = tx.objectStore(STORE_NAME);

  const enrichedEntry = {
    id: crypto.randomUUID(),
    patientId,
    time: new Date().toISOString(),

    // Attribution
    actor: entry.actor || "system",
    user: entry.user || "system",

    // Contextual Threading
    runId: entry.runId || null,

    // The Payload
    action: entry.action || "unspecified action",
    rationale: entry.rationale || "",

    // Compliance & Safety
    rule: entry.rule || null,
    stabilityIndex: entry.stabilityIndex ?? 100,
    compliance: entry.compliance || 'info',

    // Reasoning Drift
    driftReasons: entry.driftReasons || [],

    // Extensibility
    metadata: entry.metadata || {},
  };

  await store.add(enrichedEntry);
  await tx.done;

  return enrichedEntry;
};

/**
 * Clear the audit trail for a patient (for testing/debug)
 */
export const clearAuditTrail = async (patientId) => {
  const db = await getDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  const store = tx.objectStore(STORE_NAME);
  const index = store.index('patientId');

  const keys = await index.getAllKeys(patientId);
  for (const key of keys) {
    await store.delete(key);
  }
  await tx.done;

  // Also clean legacy localStorage if it still exists
  localStorage.removeItem(getLegacyKey(patientId));
};