import React from 'react';
import { calculateDignityScore } from '../utils/calculateDignityScore';

const ScoreGauge = ({ auditTrail }) => {
    const { score, status, details } = calculateDignityScore(auditTrail);

    const getStatusColor = () => {
        if (status === 'Healthy') return 'text-green-400 stroke-green-400';
        if (status === 'Watch') return 'text-yellow-400 stroke-yellow-400';
        return 'text-red-400 stroke-red-400';
    };

    return (
        <div className="p-6 rounded-2xl bg-white/[0.03] border border-white/10 backdrop-blur-md">
            <div className="flex justify-between items-start mb-4">
                <h4 className="text-[10px] font-bold uppercase tracking-widest text-white/40">Dignity Score</h4>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded bg-white/5 border border-white/10 ${getStatusColor()}`}>
                    {status}
                </span>
            </div>

            <div className="flex items-center gap-6">
                <div className="relative w-16 h-16">
                    <svg className="w-full h-full transform -rotate-90">
                        <circle cx="32" cy="32" r="28" stroke="currentColor" strokeWidth="4" fill="transparent" className="text-white/5" />
                        <circle 
                            cx="32" cy="32" r="28" stroke="currentColor" strokeWidth="4" fill="transparent" 
                            strokeDasharray={175}
                            strokeDashoffset={175 - (175 * score) / 100}
                            strokeLinecap="round"
                            className={`transition-all duration-1000 ease-out ${getStatusColor()}`}
                        />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center text-lg font-light text-white">
                        {score}
                    </div>
                </div>
                <div className="flex-grow">
                    <p className="text-[11px] text-white/60 leading-tight italic">
                        {details[0] || "Human agency preserved."}
                    </p>
                </div>
            </div>
        </div>
    );
};

export default ScoreGauge;
