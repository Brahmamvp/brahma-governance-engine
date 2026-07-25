// src/components/PDFExportButton.jsx
import React, { useState } from 'react';
import ComplianceCertificate from './ComplianceCertificate';

const PDFExportButton = ({ caseData, intent, policy }) => {
  const [isCertOpen, setIsCertOpen] = useState(false);

  return (
    <>
      <div className="flex justify-center my-6">
        <button
          onClick={() => setIsCertOpen(true)}
          className="bg-slate-900 hover:bg-slate-800 text-white font-bold py-3 px-8 rounded-2xl shadow-lg transition-all duration-200 flex items-center gap-2 hover:scale-[1.03] active:scale-95"
        >
          📥 Generate Ledger PDF
        </button>
      </div>

      {/* Modal with live certificate */}
      {isCertOpen && (
        <ComplianceCertificate
          caseData={caseData}
          intent={intent}
          policy={policy}
          onClose={() => setIsCertOpen(false)}
        />
      )}
    </>
  );
};

export default PDFExportButton;