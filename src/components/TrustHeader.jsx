// src/components/TrustHeader.jsx
import React from 'react';

// FIX: previously hardcoded "🔒 HIPAA Compliant | ✅ FDA 21 CFR Part 820 |
// 📋 State Audit Ready" as static text — no check anywhere in the codebase
// computes any of these. This component is currently DORMANT (not
// imported by App.jsx), so this fix is repository hygiene, not a live-demo
// change — but fixing it now means the false claim can't accidentally
// resurface if/when this component gets wired in later.
//
// Left generic rather than replaced with a different specific claim: don't
// invent new copy to fill the space just because the old copy is gone.
// Add real, computed compliance badges back only once something in the
// codebase actually evaluates HIPAA/FDA/state-audit status.
const TrustHeader = () => {
  return (
    <header className="border-b pb-4 text-center">
      <h1 className="text-3xl font-bold tracking-tight">🩺 Brahma Healthcare Audit</h1>
      <p className="text-sm text-gray-600 mt-1">
        AI Governance & Audit Dashboard
      </p>
    </header>
  );
};

export default TrustHeader;
