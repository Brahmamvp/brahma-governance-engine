import React from "react";
import ScoreGauge from "./ScoreGauge";
import { calculateComplianceScore } from "../utils/authorityEnvelope";

const ComplianceScore = ({ caseData }) => {
  const rules = Array.isArray(caseData?.rules) ? caseData.rules : [];
  const totalRules = rules.length;
  const compliantRules = rules.filter((rule) => rule?.compliant).length;

  const complianceMap = rules.reduce((acc, rule, idx) => {
    const key = rule?.id || `rule_${idx}`;
    acc[key] = !!rule?.compliant;
    return acc;
  }, {});

  const score = calculateComplianceScore(complianceMap);

  let statusText = "High Compliance";
  let statusColor = "text-green-500";

  if (score < 70) {
    statusText = "Moderate Risk";
    statusColor = "text-yellow-500";
  }

  if (score < 50) {
    statusText = "High Risk";
    statusColor = "text-red-500";
  }

  return (
    <div
      className="relative p-6 rounded-3xl
                        bg-white/[0.03] backdrop-blur-lg border border-white/[0.1] shadow-2xl
                        flex flex-col items-center justify-center"
    >
      <h3 className="text-xl font-medium text-white/90 mb-4 uppercase tracking-wider">
        Overall Compliance
      </h3>

      <div className="mb-4">
        <ScoreGauge score={score} />
      </div>

      <div className="flex flex-col items-center mt-2">
        <p className={`text-lg font-semibold ${statusColor}`}>{statusText}</p>
        <p className="text-sm text-white/50 mt-1">
          {compliantRules} of {totalRules} rules compliant.
        </p>
      </div>
    </div>
  );
};

export default ComplianceScore;
