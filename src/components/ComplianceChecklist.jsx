import React from 'react';

const ComplianceChecklist = ({ caseData }) => {
    const rules = caseData?.rules || [];

    return (
        <div className="p-8 rounded-3xl bg-white/[0.02] border border-white/10">
            <h3 className="text-xl font-light text-white mb-6">Compliance Checklist</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {rules.map((rule) => (
                    <div key={rule.id} className="flex items-center p-3 rounded-xl bg-black/20 border border-white/5">
                        <div className={`w-2 h-2 rounded-full mr-3 ${
                            rule.status === 'pass' ? 'bg-green-400' : 
                            rule.status === 'fail' ? 'bg-red-400' : 'bg-yellow-400'
                        }`} />
                        <span className="text-sm text-white/80">{rule.name}</span>
                    </div>
                ))}
                {rules.length === 0 && <p className="text-white/30 italic text-sm">No rules defined for this case.</p>}
            </div>
        </div>
    );
};

export default ComplianceChecklist;
