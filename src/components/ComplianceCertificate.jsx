import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { calculateComplianceScore } from "../utils/calculateComplianceScore";
import { generateCertificateData } from "../utils/generateCertificateData";

const ComplianceCertificate = ({ caseData, intent, policy, onClose }) => {
  const [summary, setSummary] = useState(null);
  const [integrity, setIntegrity] = useState(null);
  const [merkleRoot, setMerkleRoot] = useState(null);
  const [loading, setLoading] = useState(true);

  const fallbackCertificate = useMemo(() => {
    return generateCertificateData(caseData, intent, policy);
  }, [caseData, intent, policy]);

  const latestTrailEvent = useMemo(() => {
    const trail = caseData?.auditTrail || [];
    return trail.length > 0 ? trail[trail.length - 1] : null;
  }, [caseData]);

  useEffect(() => {
    let cancelled = false;

    const fetchLiveData = async () => {
      try {
        const [summaryRes, integrityRes, proofRes] = await Promise.all([
          fetch("http://localhost:8787/v1/audit/summary").then((r) => r.json()),
          fetch("http://localhost:8787/v1/audit/verify").then((r) => r.json()),
          fetch("http://localhost:8787/v1/audit/proof").then((r) => r.json()),
        ]);

        if (cancelled) return;

        if (summaryRes.ok) setSummary(summaryRes.summary);
        if (integrityRes.ok) setIntegrity(integrityRes.integrity);
        if (proofRes.ok) setMerkleRoot(proofRes.merkleRoot);
      } catch (err) {
        console.error("Live certificate data failed — using fallback", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchLiveData();

    return () => {
      cancelled = true;
    };
  }, [caseData?.auditTrail?.length]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const handlePrint = () => window.print();

  const rules = Array.isArray(caseData?.rules) ? caseData.rules : [];
  const complianceMap = rules.reduce((acc, rule, idx) => {
    const key = rule?.id || `rule_${idx}`;
    acc[key] = !!rule?.compliant;
    return acc;
  }, {});

  const rulesComplianceScore = calculateComplianceScore(complianceMap);

  const totalEvents =
    summary?.totalEvents ?? caseData?.auditTrail?.length ?? fallbackCertificate.totalEvents ?? 0;

  const violations = summary?.violations ?? fallbackCertificate.criticalViolations ?? 0;

  const isVerified = integrity?.valid === true;

  const contextIntegrityScore =
    summary?.contextIntegrityScore ??
    latestTrailEvent?.contextIntegrityScore ??
    latestTrailEvent?.governanceSummary?.contextIntegrityScore ??
    82;

  const intentAlignment =
    summary?.intentAlignment ??
    fallbackCertificate.intentAlignment ??
    "—";

  const dignityScore =
    summary?.dignityScore ??
    fallbackCertificate.dignityScore ??
    "—";

  const authorityMode =
    summary?.authorityMode ??
    latestTrailEvent?.governanceSummary?.authorityMode ??
    "—";

  const recommendedAction =
    summary?.recommendedAction ??
    latestTrailEvent?.governanceSummary?.recommendedAction ??
    "—";

  const isCertified =
    isVerified &&
    violations === 0 &&
    fallbackCertificate.isCertified !== false;

  const content = (
    <div
      id="cert-print-root"
      className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/95 backdrop-blur-xl"
      role="dialog"
      aria-modal="true"
    >
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @media print {
              * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
              html, body { background: #ffffff !important; }
              body > :not(#cert-print-root) { display: none !important; }
              #cert-print-root { position: static !important; inset: auto !important; padding: 0 !important; background: #ffffff !important; }
              .no-print { display: none !important; }
              .cert-container { width: 100% !important; max-width: 800px !important; margin: 0 auto !important; border-radius: 0 !important; box-shadow: none !important; border: 1px solid #e5e7eb !important; }
              .cert-container, .cert-container * { page-break-inside: avoid !important; }
              @page { size: Letter; margin: 0.6in; }
            }
          `,
        }}
      />

      <div className="absolute inset-0 no-print" onClick={onClose} aria-hidden="true" />

      <div
        className={`cert-container relative bg-white text-slate-900 w-full max-w-2xl rounded-[2.5rem] overflow-hidden shadow-2xl flex flex-col border transition-all duration-700 ${
          isVerified
            ? "border-white/20"
            : "border-red-500/50 shadow-[0_0_50px_rgba(255,0,0,0.25)]"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`p-10 text-white flex justify-between items-center ${
            isVerified ? "bg-slate-900" : "bg-red-950"
          }`}
        >
          <div>
            <h2 className="text-3xl font-black tracking-tighter italic">BRAHMA</h2>
            <p className="text-[9px] uppercase tracking-[0.3em] text-white/40 font-bold mt-1">
              Audit Continuity Engine
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">
              Verifiable Record
            </p>
            <p className="text-xs font-mono text-white/60">
              {fallbackCertificate.certId}
            </p>
          </div>
        </div>

        <div className="p-12 flex-grow bg-slate-50/50">
          <div className="flex justify-between items-start mb-8">
            <div>
              <h1 className="text-4xl font-black tracking-tight">
                Compliance Summary
              </h1>
              <p className="text-slate-500 font-medium">
                Patient:{" "}
                <span className="text-slate-900 font-bold">
                  {caseData?.patientName || "Robert Chen"}
                </span>
              </p>
              <p className="text-[10px] mt-2 text-slate-400 font-mono uppercase tracking-widest">
                Issue Date: {new Date().toLocaleDateString("en-US")}
              </p>
            </div>

            {isVerified ? (
              <div className="bg-emerald-600 text-white text-[10px] font-black px-4 py-2 rounded-full flex items-center gap-2 shadow-lg shadow-emerald-600/20">
                <span className="text-sm">✓</span> SENTINEL VERIFIED
              </div>
            ) : (
              <div className="bg-red-600 text-white text-[10px] font-black px-4 py-2 rounded-full flex items-center gap-2 shadow-lg shadow-red-600/30 animate-pulse">
                <span className="text-sm">⚠</span> INTEGRITY BREACH
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-10">
            <div className="p-6 bg-white rounded-3xl border border-slate-200 shadow-sm">
              <p className="text-[10px] uppercase font-black text-slate-400 tracking-widest mb-1">
                Intent Alignment
              </p>
              <p
                className={`text-5xl font-black ${
                  isVerified ? "text-slate-900" : "text-red-600"
                }`}
              >
                {intentAlignment}%
              </p>
            </div>

            <div className="p-6 bg-white rounded-3xl border border-slate-200 shadow-sm">
              <p className="text-[10px] uppercase font-black text-slate-400 tracking-widest mb-1">
                Dignity & Agency
              </p>
              <p className="text-5xl font-black text-slate-900">
                {dignityScore}%
              </p>
            </div>

            <div className="p-6 bg-white rounded-3xl border border-slate-200 shadow-sm">
              <p className="text-[10px] uppercase font-black text-slate-400 tracking-widest mb-1">
                Context Integrity
              </p>
              <p
                className={`text-5xl font-black ${
                  contextIntegrityScore < 55
                    ? "text-red-600"
                    : contextIntegrityScore < 70
                    ? "text-amber-600"
                    : "text-indigo-600"
                }`}
              >
                {contextIntegrityScore}%
              </p>
              <p className="text-xs text-slate-500 mt-1">
                World model trustworthiness
              </p>
            </div>

            <div className="p-6 bg-white rounded-3xl border border-slate-200 shadow-sm">
              <p className="text-[10px] uppercase font-black text-slate-400 tracking-widest mb-1">
                Rules Compliance
              </p>
              <p className="text-5xl font-black text-emerald-600">
                {rulesComplianceScore}%
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Derived from case rule checklist
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-10 p-5 bg-slate-900/5 rounded-2xl border border-slate-900/10">
            <div>
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">
                Governing Intent
              </p>
              <p className="text-[11px] font-mono font-bold text-slate-600">
                {intent?.id || "intent_default_001"} v
                {intent?.version || "2026.02"}
              </p>
            </div>
            <div>
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">
                Agent Job Policy
              </p>
              <p className="text-[11px] font-mono font-bold text-slate-600">
                {policy?.id || "agent_policy_default_001"} v
                {policy?.version || "2026.03"}
              </p>
            </div>
          </div>

          <div className="space-y-4 mb-10">
            <div className="flex justify-between items-center text-xs font-bold border-b border-slate-100 pb-3">
              <span className="text-slate-400 uppercase tracking-widest">
                Oversight Status
              </span>
              <span className={isVerified ? "text-emerald-600" : "text-red-600"}>
                {isVerified ? "HEALTHY" : "COMPROMISED"}
              </span>
            </div>

            <div className="flex justify-between items-center text-xs font-bold border-b border-slate-100 pb-3">
              <span className="text-slate-400 uppercase tracking-widest">
                Authority Mode
              </span>
              <span className="text-slate-900">{authorityMode}</span>
            </div>

            <div className="flex justify-between items-center text-xs font-bold border-b border-slate-100 pb-3">
              <span className="text-slate-400 uppercase tracking-widest">
                Recommended Action
              </span>
              <span className="text-slate-900">{recommendedAction}</span>
            </div>

            <div className="flex justify-between items-center text-xs font-bold border-b border-slate-100 pb-3">
              <span className="text-slate-400 uppercase tracking-widest">
                Critical Interventions
              </span>
              <span
                className={
                  violations > 0 || !isVerified ? "text-red-600" : "text-slate-900"
                }
              >
                {violations}
              </span>
            </div>

            <div className="flex justify-between items-center text-xs font-bold border-b border-slate-100 pb-3">
              <span className="text-slate-400 uppercase tracking-widest">
                Total Events Hashed
              </span>
              <span className="text-slate-900">{totalEvents}</span>
            </div>
          </div>

          {caseData?.auditTrail?.some(
            (e) => e.action === "HUMAN_OVERRIDE_SIGNED"
          ) && (
            <div className="mt-8 p-5 bg-emerald-50 border border-emerald-200 rounded-2xl">
              <p className="text-xs uppercase font-black text-emerald-700 mb-3">
                Human Co-Signature
              </p>
              {caseData.auditTrail
                .filter((e) => e.action === "HUMAN_OVERRIDE_SIGNED")
                .map((sig, i) => (
                  <div key={i} className="mb-4 last:mb-0">
                    <div className="flex justify-between text-sm">
                      <span className="font-medium text-emerald-800">
                        {sig.user}
                      </span>
                      <span className="text-emerald-600 text-xs">
                        {new Date(sig.time).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-emerald-700 italic text-sm">
                      “{sig.rationale}”
                    </p>
                  </div>
                ))}
            </div>
          )}

          {merkleRoot && (
            <div className="mt-8 p-5 bg-slate-900/5 border border-slate-200 rounded-2xl">
              <p className="text-xs uppercase font-black text-slate-400 mb-3">
                Zero-Knowledge Verifiable Proof
              </p>
              <p className="font-mono text-[10px] text-slate-700 break-all leading-tight">
                Merkle Root: {merkleRoot}
              </p>
              <p className="text-[10px] text-slate-500 mt-2">
                Auditors can independently verify this ledger without seeing PHI.
              </p>
            </div>
          )}

          {isCertified ? (
            <div className="bg-emerald-600 text-white p-5 rounded-2xl text-center text-[12px] font-black uppercase tracking-[0.25em] shadow-xl shadow-emerald-600/20">
              PASSED BRAHMA INTEGRITY STANDARD
            </div>
          ) : (
            <div className="bg-red-50 text-red-700 p-5 rounded-2xl text-center border border-red-200 shadow-lg">
              <p className="text-[12px] font-black uppercase tracking-[0.25em] mb-1">
                CERTIFICATION WITHHELD
              </p>
              <p className="text-[10px] font-medium opacity-70 italic">
                {!isVerified
                  ? "Reason: Ledger Cryptographic Failure"
                  : "Reason: Governance Violation Delta"}
              </p>
            </div>
          )}

          {loading && (
            <p className="mt-6 text-center text-xs text-slate-400 font-mono uppercase tracking-widest">
              Loading live ledger attestations...
            </p>
          )}
        </div>

        <div className="no-print p-8 bg-white border-t border-slate-100 flex justify-between items-center">
          <button
            onClick={onClose}
            className="text-slate-400 font-black text-[10px] uppercase tracking-widest hover:text-red-500 transition-colors"
          >
            Dismiss Record
          </button>

          <button
            onClick={handlePrint}
            className={`px-10 py-4 rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all duration-300 hover:scale-[1.03] active:scale-95 ${
              isVerified
                ? "bg-slate-900 text-white shadow-xl shadow-slate-900/20"
                : "bg-red-600 text-white shadow-xl shadow-red-600/30"
            }`}
          >
            {isVerified ? "Generate Ledger PDF" : "Export Forensic Logs"}
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
};

export default ComplianceCertificate;