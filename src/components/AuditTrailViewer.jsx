// src/components/AuditTrailViewer.jsx
import React, { useState, useEffect } from 'react';
import { addAuditEntry } from '../hooks/useAuditTrail.js';

const getIcon = (complianceStatus) => {
    switch (complianceStatus) {
        case 'pass':
            return { icon: "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z", color: 'text-green-400 border-green-400' };
        case 'fail':
            return { icon: "M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z", color: 'text-red-400 border-red-400' };
        case 'warning':
            return { icon: "M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z", color: 'text-yellow-400 border-yellow-400' };
        case 'info':
        default:
            return { icon: "M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z", color: 'text-blue-400 border-blue-400' };
    }
};

const AuditTrailViewer = ({ caseData }) => {
    const auditTrail = caseData?.auditTrail || [];
    const patientId = caseData?.patientId || caseData?.id || 'default-case';

    // ── HITL Flag Modal State ──
    const [showFlagModal, setShowFlagModal] = useState(false);
    const [flaggedEventId, setFlaggedEventId] = useState(null);
    const [correctionText, setCorrectionText] = useState('');

    const handleFlagClick = (eventId) => {
        setFlaggedEventId(eventId);
        setCorrectionText('');
        setShowFlagModal(true);
    };

    const handleSubmitCorrection = async () => {
        if (!correctionText.trim() || !flaggedEventId) return;

        const overrideEntry = {
            actor: 'human',
            user: 'Clinician Override',
            action: 'HUMAN_OVERRIDE_SIGNED',
            rationale: correctionText,
            rule: 'clinician-review',
            compliance: 'info',
            metadata: {
                flaggedEventId,
                correctionType: 'human-review',
            },
        };

        try {
            await addAuditEntry(patientId, overrideEntry);
            console.log(`✅ Human override logged for event ${flaggedEventId}`);
        } catch (err) {
            console.error('Failed to log override', err);
        }

        setShowFlagModal(false);
        setFlaggedEventId(null);
        setCorrectionText('');
    };

    // Close modal with Escape key
    useEffect(() => {
        const handleEsc = (e) => {
            if (e.key === 'Escape') setShowFlagModal(false);
        };
        if (showFlagModal) window.addEventListener('keydown', handleEsc);
        return () => window.removeEventListener('keydown', handleEsc);
    }, [showFlagModal]);

    return (
        <div className="relative p-8 rounded-3xl overflow-hidden bg-white/[0.03] backdrop-blur-lg border border-white/[0.1] shadow-2xl">
            {/* Header Section */}
            <div className="flex justify-between items-center mb-8">
                <h2 className="text-3xl font-light text-white tracking-wide">
                    Audit Provenance
                </h2>
                <div className="text-xs font-mono text-white/30 uppercase tracking-widest">
                    Feb 2026 Compliance Protocol v4.2
                </div>
            </div>
            
            {/* Timeline Container */}
            <div className="space-y-12 border-l border-white/10 ml-6 pl-10 relative">
                {auditTrail.map((event, index) => {
                    const { icon, color } = getIcon(event.compliance);
                    const isDriftAlert = event.stabilityIndex && event.stabilityIndex < 90;
                    const isAgent = event.actor === 'agent';

                    return (
                        <div key={event.id || index} className="relative group">
                            
                            {/* RunID Threading Line */}
                            {event.runId && index < auditTrail.length - 1 && (
                                <div className="absolute -left-[2.6rem] top-10 bottom-[-48px] w-0.5 bg-indigo-500/20 rounded-full" />
                            )}
                            
                            {/* Timeline Icon Badge */}
                            <div className={`absolute -left-[3.1rem] top-0 w-10 h-10 rounded-xl flex items-center justify-center 
                                             ring-8 ring-gray-950 ${color} bg-gray-900 border shadow-xl transition-transform group-hover:scale-110 z-10`}>
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={icon}/>
                                </svg>
                            </div>

                            {/* Main Content Card */}
                            <div className={`p-6 rounded-2xl transition-all border ${isDriftAlert ? 'border-red-500/30 bg-red-500/5' : 'border-white/[0.05] bg-white/[0.02]'} hover:border-white/20`}>
                                
                                {/* Top Meta Row */}
                                <div className="flex justify-between items-start mb-4">
                                    <div>
                                        <span className={`text-[10px] font-bold uppercase tracking-tighter px-2 py-0.5 rounded mr-2 
                                                        ${isAgent ? 'bg-indigo-500/20 text-indigo-300' : 'bg-green-500/20 text-green-300'}`}>
                                            {event.actor || 'system'}
                                        </span>
                                        <span className="text-xs font-mono text-white/40">{event.time}</span>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-xs text-white/60 font-medium">{event.user}</p>
                                        {event.runId && (
                                            <p className="text-[9px] font-mono text-white/20">RUN: {event.runId.slice(0, 8)}</p>
                                        )}
                                    </div>
                                </div>

                                {/* Action Title */}
                                <p className="text-xl font-medium text-white mb-3">
                                    {event.action}
                                </p>
                                
                                {/* Reasoning Block */}
                                {event.rationale && (
                                    <div className="bg-black/20 p-4 rounded-lg border border-white/5 mb-4">
                                        <p className="text-[10px] font-bold text-white/30 uppercase mb-2">Internal Reasoning Chain</p>
                                        <p className="text-sm text-white/70 leading-relaxed italic">
                                            "{event.rationale}"
                                        </p>
                                    </div>
                                )}

                                {/* Drift Warnings */}
                                {isDriftAlert && event.driftReasons && event.driftReasons.length > 0 && (
                                    <div className="mb-4 space-y-1">
                                        {event.driftReasons.map((reason, i) => (
                                            <div key={i} className="text-[11px] text-red-400 flex items-center">
                                                <span className="mr-2">⚠️</span> {reason}
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {/* Tags & Indices Footer */}
                                <div className="flex flex-wrap gap-2 pt-2 border-t border-white/5">
                                    {event.rule && (
                                        <span className="text-[10px] font-mono border border-white/10 px-2 py-1 rounded bg-white/5 text-white/60">
                                            Reg: {event.rule}
                                        </span>
                                    )}
                                    <div className={`flex items-center text-[10px] font-bold px-2 py-1 rounded border
                                                    ${isDriftAlert ? 'border-red-500/40 text-red-400 bg-red-500/10' : 'border-indigo-500/40 text-indigo-400 bg-indigo-500/10'}`}>
                                        STABILITY: {event.stabilityIndex}%
                                    </div>

                                    {/* Context Integrity Badge - NEW */}
                                    {event.contextIntegrityScore !== undefined && (
                                        <div className={`flex items-center text-[10px] font-bold px-2 py-1 rounded border
                                                        ${event.contextIntegrityScore < 70 ? 'border-red-500/40 text-red-400 bg-red-500/10' : 'border-emerald-500/40 text-emerald-400 bg-emerald-500/10'}`}>
                                            CONTEXT: {event.contextIntegrityScore}%
                                        </div>
                                    )}

                                    {/* Flag Button */}
                                    <button
                                        onClick={() => handleFlagClick(event.id || index)}
                                        className="ml-auto text-xs flex items-center gap-1 px-3 py-1 rounded-xl bg-white/5 hover:bg-red-500/10 hover:text-red-400 transition-colors border border-white/10"
                                    >
                                        <span className="text-red-400">⚑</span>
                                        Flag Decision
                                    </button>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* ── IMPROVED FLAG MODAL ── */}
            {showFlagModal && (
                <div 
                    className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 backdrop-blur-md"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) setShowFlagModal(false);
                    }}
                >
                    <div 
                        className="bg-slate-900 border border-white/20 rounded-3xl w-full max-w-md mx-4 p-8 shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <h3 className="text-2xl font-medium text-white mb-2">Flag This Decision</h3>
                        <p className="text-white/70 text-sm mb-6">
                            Provide a correction or override rationale.<br />
                            This will be logged immutably.
                        </p>

                        <textarea
                            value={correctionText}
                            onChange={(e) => setCorrectionText(e.target.value)}
                            placeholder="Why are you flagging or correcting this decision?"
                            className="w-full h-40 bg-white/10 border border-white/30 rounded-2xl p-5 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-red-400 resize-none text-base"
                        />

                        <div className="flex gap-3 mt-8">
                            <button
                                onClick={() => setShowFlagModal(false)}
                                className="flex-1 py-4 rounded-2xl border border-white/30 text-white hover:bg-white/10 transition font-medium"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSubmitCorrection}
                                disabled={!correctionText.trim()}
                                className="flex-1 py-4 rounded-2xl bg-red-500 hover:bg-red-600 disabled:opacity-50 text-white font-medium transition"
                            >
                                Log Override
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AuditTrailViewer;