"use client";

import { useState, useMemo, useCallback } from "react";
import type { Instance, OntologyProperty } from "../lib/ontologyTypes";

interface StatementCreatorProps {
  isOpen: boolean;
  onClose: () => void;
  subject: Instance;
  properties: OntologyProperty[];
  instances: Instance[];
  onCreate: (subjectId: string, propertyId: string, objectId?: string, valueLiteral?: string) => void;
}

export default function StatementCreator({
  isOpen,
  onClose,
  subject,
  properties,
  instances,
  onCreate,
}: StatementCreatorProps) {
  const [selectedPropertyId, setSelectedPropertyId] = useState("");
  const [selectedObjectId, setSelectedObjectId] = useState("");
  const [valueLiteral, setValueLiteral] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Filter properties by domain (matching subject's class)
  const applicableProperties = useMemo(() => {
    return properties.filter((p) => {
      if (!p.domainClassId) return true; // No domain restriction
      return p.domainClassId === subject.classId;
    });
  }, [properties, subject.classId]);

  const selectedProperty = useMemo(
    () => properties.find((p) => p.id === selectedPropertyId),
    [properties, selectedPropertyId]
  );

  const isObjectProperty = selectedProperty?.propertyType === "object";

  // Filter instances for object property range
  const rangeInstances = useMemo(() => {
    if (!isObjectProperty || !selectedProperty?.rangeClassId) return instances;
    return instances.filter((i) => i.classId === selectedProperty.rangeClassId);
  }, [isObjectProperty, selectedProperty, instances]);

  const handleCreate = useCallback(() => {
    setError(null);

    if (!selectedPropertyId) {
      setError("Please select a property");
      return;
    }

    if (isObjectProperty) {
      if (!selectedObjectId) {
        setError("Please select a target instance");
        return;
      }
      onCreate(subject.id, selectedPropertyId, selectedObjectId, undefined);
    } else {
      if (!valueLiteral.trim()) {
        setError("Please enter a value");
        return;
      }
      onCreate(subject.id, selectedPropertyId, undefined, valueLiteral.trim());
    }

    // Reset
    setSelectedPropertyId("");
    setSelectedObjectId("");
    setValueLiteral("");
    onClose();
  }, [
    selectedPropertyId,
    isObjectProperty,
    selectedObjectId,
    valueLiteral,
    subject.id,
    onCreate,
    onClose,
  ]);

  const handleClose = useCallback(() => {
    setError(null);
    setSelectedPropertyId("");
    setSelectedObjectId("");
    setValueLiteral("");
    onClose();
  }, [onClose]);

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm"
        onClick={handleClose}
      />

      {/* Modal */}
      <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[90vw] max-w-[420px] bg-[#1a1a24]/95 backdrop-blur-xl border border-[#2a2a3a] rounded-xl shadow-2xl flex flex-col max-h-[80vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#2a2a3a]">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-semibold text-white/60 uppercase tracking-wider">
              New Statement
            </span>
            <span className="text-[11px] text-white/30 truncate max-w-[280px]">
              About: {subject.label}
            </span>
          </div>
          <button
            onClick={handleClose}
            className="w-6 h-6 rounded-md bg-white/5 hover:bg-white/10 text-white/40 hover:text-white/70 flex items-center justify-center cursor-pointer transition-colors"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-5 py-5 flex flex-col gap-5">
          {/* Subject */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] uppercase tracking-widest font-semibold text-white/40">
              Subject
            </label>
            <div className="px-3 py-2 rounded-lg border border-[#2a2a3a] bg-[#0f0f13]/60 text-sm text-white/60">
              {subject.label}
            </div>
          </div>

          {/* Property */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] uppercase tracking-widest font-semibold text-white/40">
              Property
            </label>
            <div className="relative">
              <select
                value={selectedPropertyId}
                onChange={(e) => {
                  setSelectedPropertyId(e.target.value);
                  setSelectedObjectId("");
                  setValueLiteral("");
                  setError(null);
                }}
                className="w-full appearance-none rounded-lg border border-[#2a2a3a] bg-[#0f0f13]/80 px-3 py-2.5 text-sm text-white/80 outline-none focus:border-white/20 focus:ring-1 focus:ring-white/10 transition-colors cursor-pointer"
              >
                <option value="">Select a property...</option>
                {applicableProperties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label} ({p.propertyType})
                  </option>
                ))}
              </select>
              <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-white/30">
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </div>
            </div>
            {applicableProperties.length === 0 && (
              <p className="text-[11px] text-white/20">
                No properties available for this class.
              </p>
            )}
          </div>

          {/* Object / Value */}
          {selectedProperty && (
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] uppercase tracking-widest font-semibold text-white/40">
                {isObjectProperty ? "Target Instance" : "Value"}
              </label>
              {isObjectProperty ? (
                <div className="relative">
                  <select
                    value={selectedObjectId}
                    onChange={(e) => {
                      setSelectedObjectId(e.target.value);
                      setError(null);
                    }}
                    className="w-full appearance-none rounded-lg border border-[#2a2a3a] bg-[#0f0f13]/80 px-3 py-2.5 text-sm text-white/80 outline-none focus:border-white/20 focus:ring-1 focus:ring-white/10 transition-colors cursor-pointer"
                  >
                    <option value="">Select an instance...</option>
                    {rangeInstances.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.label}
                      </option>
                    ))}
                  </select>
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-white/30">
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m6 9 6 6 6-6" />
                    </svg>
                  </div>
                </div>
              ) : (
                <input
                  type="text"
                  value={valueLiteral}
                  onChange={(e) => {
                    setValueLiteral(e.target.value);
                    setError(null);
                  }}
                  placeholder="Enter value..."
                  className="w-full rounded-lg border border-[#2a2a3a] bg-[#0f0f13]/80 px-3 py-2.5 text-sm text-white/80 placeholder:text-white/20 outline-none focus:border-white/20 focus:ring-1 focus:ring-white/10 transition-colors"
                />
              )}
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-300">
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-[#2a2a3a]">
          <button
            onClick={handleClose}
            className="text-xs bg-white/5 hover:bg-white/10 text-white/50 border border-white/10 rounded-lg px-4 py-2 cursor-pointer transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleCreate}
            disabled={!selectedPropertyId}
            className="text-xs bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/30 rounded-lg px-4 py-2 cursor-pointer transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          >
            Create
          </button>
        </div>
      </div>
    </>
  );
}
