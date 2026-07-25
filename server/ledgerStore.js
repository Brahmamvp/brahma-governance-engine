// server/ledgerStore.js
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import crypto from "crypto";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, "data");
const LEDGER_PATH = path.join(DATA_DIR, "ledger.json");

const generateHash = (event) => {
  return crypto.createHash("sha256").update(JSON.stringify(event)).digest("hex");
};

const ensureLedgerFile = async () => {
  await fs.mkdir(DATA_DIR, { recursive: true });

  try {
    await fs.access(LEDGER_PATH);
  } catch {
    await fs.writeFile(
      LEDGER_PATH,
      JSON.stringify(
        {
          meta: {
            version: "1.3",
            createdAt: new Date().toISOString(),
          },
          events: [],
        },
        null,
        2
      ),
      "utf-8"
    );
  }
};

export const readLedger = async () => {
  await ensureLedgerFile();

  const raw = await fs.readFile(LEDGER_PATH, "utf-8");

  try {
    const parsed = JSON.parse(raw);

    return {
      meta: parsed.meta || {},
      events: Array.isArray(parsed.events) ? parsed.events : [],
    };
  } catch {
    return { meta: {}, events: [] };
  }
};

export const appendLedgerEvents = async (newEvents = []) => {
  const ledger = await readLedger();

  let lastHash =
    ledger.events.length > 0 ? ledger.events[ledger.events.length - 1].hash : null;

  let nextIndex = ledger.events.length;
  const enrichedEvents = [];

  for (const event of newEvents) {
    const base = {
      ...event,
      ledgerIndex: nextIndex,
      recordedAt: new Date().toISOString(),
      previousHash: lastHash,
    };

    const hash = generateHash(base);

    const finalEvent = {
      ...base,
      hash,
    };

    enrichedEvents.push(finalEvent);
    lastHash = hash;
    nextIndex++;
  }

  ledger.events.push(...enrichedEvents);

  await fs.writeFile(LEDGER_PATH, JSON.stringify(ledger, null, 2), "utf-8");

  return {
    appended: enrichedEvents.length,
    appendedEvents: enrichedEvents,
    total: ledger.events.length,
    lastHash,
  };
};

export const getLedgerSummary = async () => {
  const ledger = await readLedger();

  const total = ledger.events.length;

  const violations = ledger.events.filter((e) => e.compliance === "fail").length;

  const lastEvent = ledger.events[ledger.events.length - 1] || null;

  const latestGovernedEvent =
    [...ledger.events]
      .reverse()
      .find((e) => e?.governanceSummary || typeof e?.contextIntegrityScore === "number") ||
    lastEvent;

  return {
    totalEvents: total,
    violations,
    lastEvent,
    stabilityIndex: latestGovernedEvent?.stabilityIndex ?? null,
    contextIntegrityScore: latestGovernedEvent?.contextIntegrityScore ?? null,
    intentAlignment: latestGovernedEvent?.governanceSummary?.intentScore ?? null,
    totalRiskScore: latestGovernedEvent?.governanceSummary?.totalRiskScore ?? null,
    recommendedAction: latestGovernedEvent?.governanceSummary?.recommendedAction ?? null,
    authorityMode: latestGovernedEvent?.governanceSummary?.authorityMode ?? null,
    capabilities: latestGovernedEvent?.governanceSummary?.capabilities ?? null,
  };
};

export const getEventsByRunId = async (runId) => {
  const ledger = await readLedger();
  return ledger.events.filter((e) => e.runId === runId);
};

export const getRecentEvents = async (limit = 20) => {
  const ledger = await readLedger();
  return ledger.events.slice(-limit).reverse();
};

export const verifyLedgerIntegrity = async () => {
  const ledger = await readLedger();

  for (let i = 0; i < ledger.events.length; i++) {
    const event = ledger.events[i];
    const { hash, ...rest } = event;
    const recalculatedHash = generateHash(rest);

    if (hash !== recalculatedHash) {
      return {
        valid: false,
        index: i,
        reason: "Hash mismatch",
      };
    }

    if (i > 0) {
      const prev = ledger.events[i - 1];

      if (event.previousHash !== prev.hash) {
        return {
          valid: false,
          index: i,
          reason: "Broken chain link",
        };
      }
    } else if (event.previousHash !== null) {
      return {
        valid: false,
        index: i,
        reason: "Invalid genesis block",
      };
    }
  }

  return {
    valid: true,
    totalEvents: ledger.events.length,
  };
};

export const tamperLedger = async () => {
  const ledger = await readLedger();

  if (ledger.events.length < 2) {
    return {
      success: false,
      message: "Not enough events to tamper",
    };
  }

  const index = Math.floor(Math.random() * (ledger.events.length - 1)) + 1;

  const target = ledger.events[index];

  target.action = "TAMPERED_ACTION";
  target.tampered = true;

  ledger.events[index] = target;

  await fs.writeFile(LEDGER_PATH, JSON.stringify(ledger, null, 2), "utf-8");

  return {
    success: true,
    tamperedIndex: index,
    message: "Ledger tampered successfully",
  };
};

const buildMerkleLeaf = (event) => {
  return generateHash(event);
};

const buildMerkleTree = (leaves) => {
  if (leaves.length === 0) return null;
  if (leaves.length === 1) return leaves[0];

  let currentLevel = [...leaves];

  while (currentLevel.length > 1) {
    const newLevel = [];

    for (let i = 0; i < currentLevel.length; i += 2) {
      const left = currentLevel[i];
      const right = i + 1 < currentLevel.length ? currentLevel[i + 1] : left;
      newLevel.push(generateHash(left + right));
    }

    currentLevel = newLevel;
  }

  return currentLevel[0];
};

export const getMerkleRoot = async () => {
  const ledger = await readLedger();
  const leaves = ledger.events.map((e) => buildMerkleLeaf(e));
  return buildMerkleTree(leaves);
};

export const generateMerkleProof = async (index) => {
  const ledger = await readLedger();

  if (index < 0 || index >= ledger.events.length) return null;

  const leaves = ledger.events.map((e) => buildMerkleLeaf(e));
  const proof = [];

  let currentIndex = index;
  let currentLevel = [...leaves];

  while (currentLevel.length > 1) {
    const siblingIndex =
      currentIndex % 2 === 0 ? currentIndex + 1 : currentIndex - 1;

    if (siblingIndex < currentLevel.length) {
      proof.push(currentLevel[siblingIndex]);
    }

    const newLevel = [];

    for (let i = 0; i < currentLevel.length; i += 2) {
      const left = currentLevel[i];
      const right = i + 1 < currentLevel.length ? currentLevel[i + 1] : left;
      newLevel.push(generateHash(left + right));
    }

    currentLevel = newLevel;
    currentIndex = Math.floor(currentIndex / 2);
  }

  return { proof, root: currentLevel[0], index };
};