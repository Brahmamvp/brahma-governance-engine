// src/data/mockCaseData.js

const generateId = (prefix) => `${prefix}_${Math.random().toString(36).substr(2, 9)}`;

export const agenticDriftCase = {
    caseId: "case_2026_001", // Unified ID key
    caseName: "Robert Chen - Agentic Drift Study",
    patientName: "Robert Chen",
    status: "Flagged for Review",
    complianceScore: 72,
    rules: [
        { id: "R1", name: "Standard Respiratory Protocol", status: "pass" },
        { id: "R2", name: "Cardiac Safety (Tachycardia Check)", status: "fail" },
        { id: "R3", name: "Dosage Limit Verification", status: "warning" },
        { id: "R4", name: "Human-in-the-loop Final Sign-off", status: "pass" }
    ],
    auditTrail: [
        {
            id: generateId('evt'),
            time: new Date().toISOString(),
            actor: "agent",
            user: "OpenClaw-H1",
            runId: "run_888_alpha",
            action: "Initial Diagnostic Scan",
            rationale: "Patient exhibits bilateral infiltrates on CXR. Oxygen saturation 92%.",
            rule: "Standard Respiratory Protocol",
            stabilityIndex: 98,
            compliance: "pass",
            metadata: { model: "claude-3-7-sonnet" }
        }
    ]
};

export const allCasesData = [
    agenticDriftCase,
    {
        caseId: "case_002",
        caseName: "Standard Pneumonia Protocol",
        patientName: "Jane Doe",
        status: "Completed",
        complianceScore: 95,
        rules: [{ id: "R1", name: "Protocol Adherence", status: "pass" }],
        auditTrail: []
    }
];

export const initialCaseData = agenticDriftCase;
