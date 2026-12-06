// src/components/RawAuditDebugger.jsx

import React, { useState, useEffect } from 'react';

// Real SHA-256 via the browser's Web Crypto API — no dependency needed.
async function sha256Hex(input) {
    const data = typeof input === 'string' ? input : JSON.stringify(input);
    const encoder = new TextEncoder();
    const digestBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(data));
    return Array.from(new Uint8Array(digestBuffer))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
}

const RawAuditDebugger = ({ caseData }) => {
    const [isExpanded, setIsExpanded] = useState(false);
    const [copied, setCopied] = useState(false);
    const [contentHash, setContentHash] = useState(null);
    const [hashError, setHashError] = useState(false);

    const rawJson = JSON.stringify(caseData, null, 2);

    // FIX: previously safeHash() returned crypto.randomUUID() truncated —
    // a random value with no relationship to the displayed content, that
    // changed on every re-render. This computes a real SHA-256 of the
    // exact JSON shown below, recomputed whenever caseData changes.
    useEffect(() => {
        let cancelled = false;

        sha256Hex(rawJson)
            .then((hash) => {
                if (!cancelled) {
                    setContentHash(hash);
                    setHashError(false);
                }
            })
            .catch((err) => {
                console.error('Hash computation failed:', err);
                if (!cancelled) setHashError(true);
            });

        return () => {
            cancelled = true;
        };
    }, [rawJson]);

    const handleCopy = (e) => {
        e.stopPropagation();
        navigator.clipboard.writeText(rawJson);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000); // Reset toast after 2s
    };

    return (
        <div className="mt-12 rounded-3xl border border-white/10 bg-black/40 overflow-hidden backdrop-blur-md">
            <div 
                className="p-4 flex items-center justify-between cursor-pointer hover:bg-white/5 transition-colors"
                onClick={() => setIsExpanded(!isExpanded)}
            >
                <div className="flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
                    <h3 className="text-xs font-mono uppercase tracking-[0.2em] text-white/50">
                        Raw Case Data (JSON) — Local Debug View
                    </h3>
                </div>
                <div className="flex items-center gap-4">
                    <button 
                        onClick={handleCopy}
                        className="text-[10px] font-mono text-indigo-400 hover:text-indigo-300 uppercase underline"
                    >
                        {copied ? 'Copied!' : 'Copy Payload'}
                    </button>
                    <span className="text-white/30 text-lg transition-transform duration-300" style={{ transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)' }}>
                        {isExpanded ? '−' : '+'}
                    </span>
                </div>
            </div>

            {isExpanded && (
                <div className="p-6 border-t border-white/5 animate-in fade-in slide-in-from-top-2">
                    <div className="relative">
                        <div className="absolute inset-0 pointer-events-none bg-gradient-to-b from-transparent via-white/[0.01] to-transparent bg-[length:100%_4px]" />
                        <pre className="text-[11px] font-mono text-indigo-300/80 overflow-x-auto p-4 bg-black/60 rounded-xl max-h-[500px] leading-relaxed scrollbar-thin scrollbar-thumb-white/10">
                            {rawJson}
                        </pre>
                    </div>
                    <div className="mt-4 flex justify-between items-center">
                        {/* RELABELED: this is a real SHA-256 of the JSON shown above,
                            computed client-side for local integrity checking (e.g.
                            "did this panel's content change between two screenshots").
                            It is NOT part of the server's hash-chained ledger and does
                            NOT constitute cryptographic proof of the audit trail's
                            history — that guarantee lives in server/ledgerStore.js's
                            chain, verified via /v1/audit/verify. */}
                        <p className="text-[10px] font-mono text-white/20">
                            {hashError
                                ? 'Hash unavailable'
                                : contentHash
                                ? `SHA-256 (this view): ${contentHash.slice(0, 16)}...`
                                : 'Computing hash…'}
                        </p>
                        <p className="text-[10px] font-mono text-white/20 uppercase tracking-widest">
                            Brahma Protocol v4.2.0
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
};

export default RawAuditDebugger;
