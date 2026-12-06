// src/utils/executionManifestGenerator.js

import { getAuditMemoryLedger } from './driftDetectionEngine';
import { getMcpCallLog } from './mcpClientWrapper';

// Real SHA-256 via the browser's Web Crypto API.
async function sha256Hex(input) {
    const data = typeof input === 'string' ? input : JSON.stringify(input);
    const encoder = new TextEncoder();
    const digestBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(data));
    return Array.from(new Uint8Array(digestBuffer))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
}

/**
 * Generates the Execution Manifest for the session.
 *
 * FIX: manifestHash was previously `Math.random().toString(36)` — explicitly
 * a "hash simulation" per the original comment, changing on every call with
 * no relationship to the manifest content. This now computes a real SHA-256
 * of the manifest's own fields.
 *
 * SCOPE NOTE (deliberately not fixed here — Truth Map Tier 2, item #7):
 * - computeBoundary, modelVersion, encryptionState, hipaaRetention, and
 *   euAiActRisk below are still hardcoded placeholder values, not derived
 *   from any real check. The hash is now a correct hash of THIS content —
 *   it does not make the content itself true.
 * - totalLedgerEntries reads from driftDetectionEngine.js's in-memory
 *   ledger, which nothing in the reviewed codebase currently writes to —
 *   this will likely report 0 even after a real session. It is NOT the
 *   server's hash-chained ledger count (see server/ledgerStore.js /
 *   GET /v1/audit/summary for the real figure).
 *
 * This function is now async (crypto.subtle.digest returns a Promise).
 * Any caller must be updated to `await generateExecutionManifest(...)`.
 *
 * @param {string} caseId - The unique case identifier.
 * @param {object} finalFinding - The final audit conclusion.
 */
export const generateExecutionManifest = async (caseId, finalFinding) => {
    const auditLedger = getAuditMemoryLedger();
    const mcpLogs = getMcpCallLog();

    const manifestCore = {
        sessionId: `SESSION-${caseId}-${Date.now()}`,
        caseId: caseId,
        dateGenerated: new Date().toISOString(),

        // PLACEHOLDER — see scope note above. Not yet derived from a real check.
        computeBoundary: 'US-East (HIPAA-VPC, On-Prem Proxy)',
        modelVersion: 'ClinicalAudit-LLM-v4.1.2',
        encryptionState: 'PHI Encrypted at Rest & Transit (AES-256)',

        finalFinding: finalFinding,

        // EVIDENCE: attached logs for local verification. See scope note
        // above regarding totalLedgerEntries reliability.
        totalLedgerEntries: auditLedger.length,
        totalMcpAccesses: mcpLogs.length,
        phiAccessedScopes: Array.from(new Set(mcpLogs.map((log) => log.scope))),

        // PLACEHOLDER — see scope note above.
        hipaaRetention: '6 Years (WORM Storage)',
        euAiActRisk: 'High-Risk System (Validated)',
    };

    const manifestHash = await sha256Hex(manifestCore);

    const manifest = {
        ...manifestCore,
        // RELABELED: this is a real SHA-256 of manifestCore above — a correct
        // content fingerprint of THIS manifest, computed and verifiable
        // client-side. It is not anchored externally and is not the same
        // guarantee as the server's hash-chained ledger.
        manifestHash: `sha256:${manifestHash}`,
    };

    console.log(`[Manifest] Execution Manifest generated for ${caseId}. Hash: sha256:${manifestHash.slice(0, 16)}...`);
    return manifest;
};
