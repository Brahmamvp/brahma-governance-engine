// src/data/fixedPneumoniaCase.js

// FIX: the `compliance` block below previously used keys like
// `hipaaCompliant: true`, `fdaAligned: true`, `stateAuditReady: true` —
// naming that reads as a real, computed compliance determination. This is
// static fixture data for a mock case, not the output of any evaluation
// (nothing in intentEngine.js, agentPolicyEngine.js, or governanceEngine.js
// reads or produces these specific fields). Renamed to make clear these
// are illustrative checklist flags for a demo case, not verified status.
//
// This file is currently DORMANT — not imported by App.jsx, which sources
// case data from mockCaseData.js instead. Fixed for hygiene / in case it's
// wired in later, not because it's user-visible today.

export const fixedPneumoniaCase = {
  patient: {
    id: "PX-203984",
    age: 64,
    gender: "Male",
    symptoms: ["Fever", "Productive cough", "Dyspnea"],
    history: ["Smoker", "Hypertension"],
  },
  diagnosis: {
    condition: "Community-acquired pneumonia",
    confidence: 0.92,
    rationale: [
      "Bilateral infiltrates on chest X-ray",
      "Fever + productive cough + dyspnea cluster",
      "Elevated WBC count (15,000/μL)",
      "Patient age + smoking history increases risk"
    ],
    model_version: "BrahmaDx-1.0",
  },
  differentials: [
    {
      condition: "COVID-19",
      probability: 0.05,
      ruled_out_by: "Recent negative PCR",
    },
    {
      condition: "Lung cancer",
      probability: 0.02,
      ruled_out_by: "Acute onset, no weight loss",
    }
  ],
  // RENAMED from hipaaCompliant / modelVersionTracked / differentialsConsidered /
  // rationaleDocumented / stateAuditReady / fdaAligned. Those names implied a
  // real determination; this is a fixture checklist, not a computed result.
  demoChecklist: {
    rationaleDocumented: true,
    modelVersionTracked: true,
    differentialsConsidered: true,
    // The three items below were regulatory-sounding claims with no backing
    // evaluation anywhere in the codebase. Removed rather than renamed —
    // there's no honest checklist equivalent to offer in their place until
    // real compliance logic exists.
  },
  time_saved: {
    traditional_minutes: 6,
    brahma_seconds: 8,
  }
};
