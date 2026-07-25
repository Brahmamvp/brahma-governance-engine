import express from "express";
import cors from "cors";
import YAML from "yamljs";
import swaggerUi from "swagger-ui-express";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs/promises";

import {
  appendLedgerEvents,
  getLedgerSummary,
  getRecentEvents,
  verifyLedgerIntegrity,
  tamperLedger,
  getMerkleRoot,
  generateMerkleProof,
} from "./ledgerStore.js";

import { evaluateEventAgainstGovernance } from "../src/utils/governanceEngine.js";
import { DEFAULT_INTENT } from "../src/utils/intentEngine.js";
import { DEFAULT_AGENT_POLICY } from "../src/utils/agentPolicyEngine.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 8787;

app.use(cors());
app.use(express.json());

const swaggerPath = path.join(__dirname, "openapi.yaml");

let swaggerDocument = null;

try {
  swaggerDocument = YAML.load(swaggerPath);
} catch (error) {
  console.warn("OpenAPI YAML failed to parse. Swagger docs disabled.");
  console.warn(error?.message || error);
}

app.get("/openapi.yaml", (_req, res) => {
  res.sendFile(swaggerPath);
});

if (swaggerDocument) {
  app.use(
    "/docs",
    swaggerUi.serve,
    swaggerUi.setup(swaggerDocument, {
      explorer: true,
      swaggerOptions: { url: "/openapi.yaml" },
    })
  );
} else {
  app.get("/docs", (_req, res) => {
    res.status(503).send("Swagger docs unavailable: OpenAPI YAML parse error.");
  });
}

app.get("/health", (_req, res) => {
  res.json({
    ok: true,
    service: "brahma-governance-runtime",
    status: "operational",
    timestamp: new Date().toISOString(),
  });
});

app.post("/v1/governance/evaluate", async (req, res) => {
  try {
    const {
      proposedEvent,
      currentTrail = [],
      intent = DEFAULT_INTENT,
      policy = DEFAULT_AGENT_POLICY,
      contextIntegrityScore = 85,
      halted = false,
      recoveryMode = false,
    } = req.body || {};

    if (
      !proposedEvent ||
      typeof proposedEvent !== "object" ||
      Array.isArray(proposedEvent)
    ) {
      return res.status(400).json({
        ok: false,
        error: "Missing or invalid proposedEvent",
      });
    }

    const prevEvent =
      currentTrail.length > 0 ? currentTrail[currentTrail.length - 1] : null;

    const gov = evaluateEventAgainstGovernance({
      prevEvent,
      proposedEvent,
      currentTrail,
      intent,
      policy,
      contextIntegrityScore,
      halted,
      recoveryMode,
    });

    const eventsToAppend = [gov.annotatedEvent];

    if (
      gov.recommendedAction === "HALT" ||
      gov.recommendedAction === "REQUIRE_HUMAN"
    ) {
      const combinedViolations = [
        ...(gov.intentViolations || []),
        ...(gov.policyViolations || []),
      ];

      const haltEvent = {
        id: `sys_halt_${Date.now()}`,
        time: new Date().toISOString(),
        actor: "system",
        user: "Brahma Sentinel",
        action:
          gov.recommendedAction === "HALT"
            ? "PROTOCOL_HALT_AND_ESCALATE"
            : "PROTOCOL_SOFT_HALT_AND_REVIEW",
        rationale:
          combinedViolations[0]?.message ||
          "Governance engine requested intervention.",
        compliance: "fail",
        stabilityIndex: gov.annotatedEvent?.stabilityIndex ?? 100,
        contextIntegrityScore,
        runId: gov.annotatedEvent?.runId || "run_live_alpha",
        metadata: {
          layer:
            (gov.policyViolations || []).length > 0
              ? "JOB_DESCRIPTION"
              : "INTENT",
          recommendedAction: gov.recommendedAction,
          contextIntegrityScore,
          authorityMode: gov.authorityMode,
          requiresHumanCheckpoint:
            gov.capabilities?.requiresHumanCheckpoint ?? false,
        },
      };

      eventsToAppend.push(haltEvent);
    }

    const result = await appendLedgerEvents(eventsToAppend);

    return res.json({
      ok: true,
      decision: gov.recommendedAction,
      authorityMode: gov.authorityMode,
      capabilities: gov.capabilities,
      appendedEvents: result.appendedEvents || eventsToAppend,
      violations: {
        intent: gov.intentViolations || [],
        policy: gov.policyViolations || [],
      },
      summary: {
        stabilityIndex:
          gov.stability || gov.annotatedEvent?.stabilityIndex || 100,
        contextIntegrityScore,
        authorityMode: gov.authorityMode,
        capabilities: gov.capabilities,
        totalRiskScore: gov.totalRiskScore,
      },
      ledgerSize: result.total,
      lastHash: result.lastHash,
      mode: "runtime",
    });
  } catch (error) {
    console.error("Governance runtime error:", error);
    return res.status(500).json({
      ok: false,
      error: "Runtime error",
      details: error.message,
    });
  }
});

app.post("/v1/audit/recovery", async (req, res) => {
  try {
    const { recoveryEvent } = req.body || {};

    if (
      !recoveryEvent ||
      typeof recoveryEvent !== "object" ||
      Array.isArray(recoveryEvent)
    ) {
      return res.status(400).json({
        ok: false,
        error: "Missing or invalid recoveryEvent",
      });
    }

    const result = await appendLedgerEvents([recoveryEvent]);

    return res.json({
      ok: true,
      total: result.total,
      lastHash: result.lastHash,
      appended: result.appended,
      appendedEvents: result.appendedEvents || [],
    });
  } catch (error) {
    console.error("Recovery log error:", error);
    return res.status(500).json({
      ok: false,
      error: "Failed to log recovery event",
      details: error.message,
    });
  }
});

app.get("/v1/audit/verify", async (_req, res) => {
  try {
    const integrity = await verifyLedgerIntegrity();
    return res.json({ ok: true, integrity });
  } catch (error) {
    console.error("Verify error:", error);
    return res.status(500).json({
      ok: false,
      error: "Ledger verification failed",
      details: error.message,
    });
  }
});

app.get("/v1/audit/recent", async (req, res) => {
  try {
    const rawLimit = Number.parseInt(req.query.limit, 10);
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? rawLimit : 25;
    const events = await getRecentEvents(limit);
    return res.json({ ok: true, events, count: events.length });
  } catch (error) {
    console.error("Recent events error:", error);
    return res.status(500).json({
      ok: false,
      error: "Failed to retrieve events",
      details: error.message,
    });
  }
});

app.get("/v1/audit/summary", async (_req, res) => {
  try {
    const summary = await getLedgerSummary();
    return res.json({ ok: true, summary });
  } catch (error) {
    console.error("Summary error:", error);
    return res.status(500).json({
      ok: false,
      error: "Failed to retrieve summary",
      details: error.message,
    });
  }
});

app.post("/v1/audit/tamper", async (_req, res) => {
  try {
    const result = await tamperLedger();
    return res.json({ ok: true, ...result });
  } catch (error) {
    console.error("Tamper error:", error);
    return res.status(500).json({
      ok: false,
      error: "Tamper simulation failed",
      details: error.message,
    });
  }
});

app.post("/v1/audit/reset", async (_req, res) => {
  try {
    const ledgerPath = path.join(__dirname, "data", "ledger.json");
    await fs.mkdir(path.dirname(ledgerPath), { recursive: true });
    await fs.writeFile(
      ledgerPath,
      JSON.stringify(
        {
          meta: { version: "1.3", resetAt: new Date().toISOString() },
          events: [],
        },
        null,
        2
      ),
      "utf-8"
    );
    return res.json({ ok: true, message: "Ledger reset" });
  } catch (error) {
    console.error("Reset error:", error);
    return res.status(500).json({
      ok: false,
      error: "Failed to reset ledger",
      details: error.message,
    });
  }
});

app.get("/v1/audit/proof", async (_req, res) => {
  try {
    const integrity = await verifyLedgerIntegrity();

    if (!integrity.valid) {
      return res.status(400).json({
        ok: false,
        error: "Ledger integrity failed — Merkle proof invalid",
        integrity,
      });
    }

    const root = await getMerkleRoot();

    return res.json({
      ok: true,
      merkleRoot: root,
      integrity: true,
      message: "Merkle root for the entire ledger",
    });
  } catch (error) {
    console.error("Merkle proof error:", error);
    return res.status(500).json({
      ok: false,
      error: "Failed to generate Merkle proof",
      details: error.message,
    });
  }
});

app.get("/v1/audit/proof/:index", async (req, res) => {
  try {
    const index = Number.parseInt(req.params.index, 10);

    if (!Number.isInteger(index) || index < 0) {
      return res.status(400).json({
        ok: false,
        error: "Invalid proof index",
      });
    }

    const integrity = await verifyLedgerIntegrity();

    if (!integrity.valid) {
      return res.status(400).json({
        ok: false,
        error: "Ledger integrity failed — cannot generate leaf proof",
        integrity,
      });
    }

    const proof = await generateMerkleProof(index);

    if (!proof) {
      return res.status(404).json({
        ok: false,
        error: "Proof not found for index",
      });
    }

    return res.json({
      ok: true,
      proof,
    });
  } catch (error) {
    console.error("Merkle leaf proof error:", error);
    return res.status(500).json({
      ok: false,
      error: "Failed to generate leaf proof",
      details: error.message,
    });
  }
});

app.listen(PORT, () => {
  console.log(`Brahma governance runtime listening on http://localhost:${PORT}`);
  console.log(`Swagger docs available at http://localhost:${PORT}/docs`);
});