# Brahma Governance Engine (Prototype)

A deterministic runtime governance, policy enforcement, and audit-logging engine for autonomous AI agents.

## Overview
As AI agents gain tool access across enterprise and regulated workflows, static prompt filters are insufficient. **Brahma** sits as a deterministic control layer between an AI agent and its execution environment—evaluating every proposed step against explicit role policies, constitutional intent hierarchies, and real-time context integrity before granting execution authority.

## Core Architecture

* **Unified Governance Engine (`src/utils/governanceEngine.js`):** Evaluates proposed agent actions against job policies and digital intent manifests, calculating risk deltas, compliance findings, and drift recovery.
* **Dynamic Authority Scaling (`src/utils/authorityEnvelope.js`):** Continuously scales agent permissions across four tiers (**Executor → Advisor → Analyst → Witness**) based on live stability and context integrity scores.
* **Context Integrity Scoring (`src/utils/computeContextIntegrity.js`):** Monitors audit exposure, temporal context freshness, warning streaks, and situational risk to dynamically tighten autonomy when uncertainty rises.
* **Role & Constitutional Guardrails (`src/utils/agentPolicyEngine.js`, `src/utils/intentEngine.js`):** Enforces explicit allow/block action boundaries, human-in-the-loop (HITL) sign-off triggers, and a strict priority hierarchy (`SAFETY > DIGNITY > COMPLIANCE > EFFICIENCY`).
* **Tamper-Evident Audit & Intervention UI (`src/components/`):** Includes live protocol halt interventions (`SentinelAlert.jsx`), SHA-256 manifest verification (`IntentManifest.jsx`), and verifiable audit summaries (`ComplianceCertificate.jsx`).

## Tech Stack
* **Frontend & Runtime Logic:** React, JavaScript (ES6+)
* **Audit & Integrity:** Deterministic rule evaluation, SHA-256 manifest hashing, Merkle root verification, IndexedDB audit trails

## Context & Status
Built as an independent research and engineering prototype exploring runtime AI governance, non-human identity boundaries, and auditable human-in-the-loop workflows.
