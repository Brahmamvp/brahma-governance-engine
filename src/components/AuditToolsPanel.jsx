import React from "react";
import { getMcpCallLog } from "../utils/mcpClientWrapper";

const AuditToolsPanel = ({ onReset, onVerify }) => {
  const handleDownload = () => {
    const log = getMcpCallLog();
    const blob = new Blob([JSON.stringify(log, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-trail-${new Date().toISOString()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleTamper = async () => {
    try {
      await fetch("http://localhost:8787/v1/audit/tamper", {
        method: "POST",
      });

      const res = await fetch(
        "http://localhost:8787/v1/audit/verify"
      );
      const data = await res.json();

      console.log("Tamper result:", data);

      if (onVerify) {
        onVerify(data.integrity);
      }
    } catch (err) {
      console.error("Tamper failed:", err);
    }
  };

  return (
    <div className="mt-8 p-4 bg-white/5 border border-white/10 rounded-xl text-white space-y-3 text-sm">
      <h3 className="text-white/80 font-semibold tracking-wide">
        Audit Trail Controls
      </h3>
      <p className="text-white/50">
        Download or clear audit trail entries stored during this session.
      </p>

      <div className="flex space-x-4">
        <button
          className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2 rounded"
          onClick={handleDownload}
        >
          Download JSON
        </button>

        <button
          className="bg-red-600 hover:bg-red-700 text-white font-semibold px-4 py-2 rounded"
          onClick={onReset}
        >
          Clear Audit Trail
        </button>

        <button
          onClick={handleTamper}
          className="px-4 py-2 rounded-xl bg-red-600 text-white hover:bg-red-700"
        >
          ⚠️ Tamper
        </button>
      </div>
    </div>
  );
};

export default AuditToolsPanel;