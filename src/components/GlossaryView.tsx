import React, { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { GlossaryEntry } from "../types";

interface GlossaryViewProps {
  glossary: GlossaryEntry[];
  onAddEntry: (entry: Omit<GlossaryEntry, "id">) => void;
  onRemoveEntry: (id: string) => void;
}

export const GlossaryView: React.FC<GlossaryViewProps> = ({
  glossary,
  onAddEntry,
  onRemoveEntry,
}) => {
  const [sourceTerm, setSourceTerm] = useState("");
  const [targetTerm, setTargetTerm] = useState("");
  const [context, setContext] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceTerm.trim() || !targetTerm.trim()) return;
    onAddEntry({
      sourceTerm: sourceTerm.trim(),
      targetTerm: targetTerm.trim(),
      context: context.trim() || undefined,
    });
    setSourceTerm("");
    setTargetTerm("");
    setContext("");
  };

  return (
    <div className="space-y-6">
      <div className="pb-5 border-b border-slate-200">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Legal Terminology Glossary
        </h1>
        <p className="mt-1 text-sm text-slate-600 max-w-2xl">
          Define mandatory legal equivalents to prevent false cognates and enforce firm-approved terms across both document translations and live interpretation sessions.
        </p>
      </div>

      {/* Add Term Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-lg p-5"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-4">
            <label
              htmlFor="glossary-source"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Source Legal Term
            </label>
            <input
              id="glossary-source"
              type="text"
              value={sourceTerm}
              onChange={(e) => setSourceTerm(e.target.value)}
              placeholder="e.g. Force Majeure"
              required
              className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B2149]"
            />
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="glossary-target"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Approved Target Equivalent
            </label>
            <input
              id="glossary-target"
              type="text"
              value={targetTerm}
              onChange={(e) => setTargetTerm(e.target.value)}
              placeholder="e.g. Fuerza Mayor"
              required
              className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B2149]"
            />
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="glossary-context"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Jurisdiction / Usage Note
            </label>
            <input
              id="glossary-context"
              type="text"
              value={context}
              onChange={(e) => setContext(e.target.value)}
              placeholder="Optional guidance"
              className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B2149]"
            />
          </div>

          <div className="md:col-span-1">
            <button
              type="submit"
              className="w-full h-10 inline-flex items-center justify-center gap-1.5 px-3 text-xs font-medium text-white bg-[#0B2149] rounded-md hover:bg-[#133266] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add
            </button>
          </div>
        </div>
      </form>

      {/* Glossary Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {glossary.length === 0 ? (
          <div className="py-12 px-6 text-center text-xs text-slate-500">
            No glossary entries defined. Add a mandatory term pair above to enforce exact legal terminology.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500">
                  <th className="py-3 px-4">Source Term</th>
                  <th className="py-3 px-4">Approved Target Equivalent</th>
                  <th className="py-3 px-4">Jurisdiction / Context</th>
                  <th className="py-3 px-4 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {glossary.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 font-serif font-medium text-slate-900">
                      {entry.sourceTerm}
                    </td>
                    <td className="py-3 px-4 font-serif text-slate-800">
                      {entry.targetTerm}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500">
                      {entry.context || "General legal usage"}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onRemoveEntry(entry.id)}
                        className="p-1.5 text-slate-400 hover:text-[#B91C1C] transition-colors cursor-pointer"
                        aria-label={`Remove ${entry.sourceTerm}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
