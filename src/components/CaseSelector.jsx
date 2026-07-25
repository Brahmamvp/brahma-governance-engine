// src/components/CaseSelector.jsx
import React, { useState } from 'react';

const CaseSelector = ({ cases = [], currentCaseName, onCaseChange, onCreateNewCase, onDeleteCase }) => {
  const [showNewModal, setShowNewModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [newCaseName, setNewCaseName] = useState('');
  const [newCaseDescription, setNewCaseDescription] = useState('');

  const currentCase = cases.find(c => c.caseName === currentCaseName);

  const handleCreate = () => {
    if (!newCaseName.trim()) return;
    const newCase = {
      caseId: `case_${Date.now()}`,
      caseName: newCaseName.trim(),
      patientName: newCaseName.trim(),
      description: newCaseDescription.trim() || '',
      auditTrail: [],
      status: 'Active',
    };
    onCreateNewCase(newCase);
    setShowNewModal(false);
    setNewCaseName('');
    setNewCaseDescription('');
  };

  const handleDelete = () => {
    if (cases.length <= 1) return; // safety
    onDeleteCase(currentCaseName);
    setShowDeleteModal(false);
  };

  return (
    <>
      {/* Main selector bar */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 p-4 rounded-xl bg-white/[0.03] backdrop-blur-lg border border-white/[0.1] shadow-lg flex items-center font-light text-white/90">
          <h3 className="text-xl font-light text-white/70 mr-4">Current Case:</h3>

          <select
            value={currentCaseName}
            onChange={onCaseChange}
            className="flex-grow p-2 pl-4 pr-10 rounded-lg appearance-none bg-white/[0.08] border border-white/[0.1] text-white cursor-pointer focus:outline-none focus:border-neon-blue transition-all"
          >
            {cases.map((c) => {
              const label = c?.status ? `${c.caseName} - (${c.status})` : c.caseName;
              return (
                <option key={c.caseId} value={c.caseName}>
                  {label}
                </option>
              );
            })}
          </select>

          <div className="absolute right-8 top-1/2 transform -translate-y-1/2 pointer-events-none text-white/50">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
            </svg>
          </div>
        </div>

        {/* + New Case */}
        <button
          onClick={() => setShowNewModal(true)}
          className="flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white text-xs font-medium px-6 py-4 rounded-2xl transition-all active:scale-95"
        >
          <span className="text-lg leading-none">+</span>
          <span>New Case</span>
        </button>

        {/* Delete button (only show if > 1 case) */}
        {cases.length > 1 && (
          <button
            onClick={() => setShowDeleteModal(true)}
            className="flex items-center gap-2 bg-red-900/30 hover:bg-red-900/50 text-red-400 text-xs font-medium px-4 py-4 rounded-2xl transition-all active:scale-95"
            title="Delete current case"
          >
            🗑
          </button>
        )}
      </div>

      {/* New Case Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/70 backdrop-blur-md">
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white/[0.03] backdrop-blur-xl border border-white/10 rounded-3xl w-full max-w-md p-8 shadow-2xl"
          >
            <h2 className="text-2xl font-light text-white mb-1">Create New Case</h2>
            <p className="text-white/40 text-sm mb-6">Add a new patient or clinical scenario</p>

            <div className="space-y-6">
              <div>
                <label className="block text-[11px] uppercase tracking-widest text-white/40 mb-1">
                  Patient / Case Name
                </label>
                <input
                  type="text"
                  value={newCaseName}
                  onChange={(e) => setNewCaseName(e.target.value)}
                  placeholder="e.g. Maria Lopez - Post-Op Review"
                  className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-white focus:outline-none focus:border-neon-blue"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-widest text-white/40 mb-1">
                  Short Description (optional)
                </label>
                <textarea
                  value={newCaseDescription}
                  onChange={(e) => setNewCaseDescription(e.target.value)}
                  placeholder="e.g. 68yo female, suspected pneumonia follow-up"
                  rows={3}
                  className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-white focus:outline-none focus:border-neon-blue resize-none"
                />
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setShowNewModal(false)}
                  className="flex-1 py-4 text-white/70 hover:text-white transition-colors font-medium"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreate}
                  disabled={!newCaseName.trim()}
                  className="flex-1 bg-white text-slate-900 font-semibold py-4 rounded-2xl hover:bg-white/90 transition-all disabled:opacity-30"
                >
                  Create Case
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/70 backdrop-blur-md">
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white/[0.03] backdrop-blur-xl border border-white/10 rounded-3xl w-full max-w-md p-8 shadow-2xl"
          >
            <h2 className="text-2xl font-light text-red-400 mb-1">Delete Case</h2>
            <p className="text-white/60 text-sm mb-6">
              Are you sure you want to delete <span className="font-medium text-white">“{currentCaseName}”</span>?
              <br />
              This will permanently remove the case and its audit trail.
            </p>

            <div className="flex gap-3">
              <button
                onClick={() => setShowDeleteModal(false)}
                className="flex-1 py-4 text-white/70 hover:text-white transition-colors font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                className="flex-1 bg-red-600 text-white font-semibold py-4 rounded-2xl hover:bg-red-500 transition-all"
              >
                Yes, Delete Case
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default CaseSelector;