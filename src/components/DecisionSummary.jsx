import React from 'react';

const DecisionSummary = ({ caseData }) => {
    const rules = caseData?.rules || [];
    const hasIssues = rules.some(r => r.status === 'fail' || r.status === 'warning');

    return (
        <div className={`p-6 rounded-2xl border ${hasIssues ? 'border-yellow-500/30 bg-yellow-500/5' : 'border-white/10 bg-white/5'}`}>
            <h3 className="text-lg font-medium text-white mb-2">Decision Summary</h3>
            <p className="text-sm text-white/60 leading-relaxed">
                {hasIssues 
                    ? "Potential compliance drift or safety warnings detected in the reasoning chain. Manual review recommended."
                    : "All automated reasoning steps align with current clinical protocols."}
            </p>
        </div>
    );
};

export default DecisionSummary;
