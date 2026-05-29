"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  Instance,
  OntologyClass,
  OntologyProperty,
  Statement,
} from "../lib/ontologyTypes";

interface InstanceDetailPanelProps {
  instance: Instance | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdate: (id: string, updates: Partial<Instance>) => void;
  classes: OntologyClass[];
  properties: OntologyProperty[];
  statements: Statement[];
  instances: Instance[];
  onCreateStatement: (stmt: Partial<Statement>) => void;
  onDeleteStatement: (id: string) => void;
}

export default function InstanceDetailPanel({
  instance,
  isOpen,
  onClose,
  onUpdate,
  classes,
  properties,
  statements,
  instances,
  onCreateStatement,
  onDeleteStatement,
}: InstanceDetailPanelProps) {
  const [localLabel, setLocalLabel] = useState("");
  const [localDescription, setLocalDescription] = useState("");
  const [showAddStatement, setShowAddStatement] = useState(false);
  const descriptionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const labelTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const instanceClass = useMemo(
    () => classes.find((c) => c.id === instance?.classId),
    [classes, instance?.classId]
  );

  // Outgoing statements (this instance is the subject)
  const outgoingStatements = useMemo(() => {
    if (!instance) return [];
    return statements.filter((s) => s.subjectId === instance.id);
  }, [statements, instance]);

  // Incoming statements (this instance is the object)
  const incomingStatements = useMemo(() => {
    if (!instance) return [];
    return statements.filter((s) => s.objectId === instance.id);
  }, [statements, instance]);

  // Group outgoing by property type
  const { objectStatements, datatypeStatements } = useMemo(() => {
    const object: Array<{ statement: Statement; property: OntologyProperty; target?: Instance }> =
      [];
    const datatype: Array<{ statement: Statement; property: OntologyProperty }> = [];

    for (const stmt of outgoingStatements) {
      const prop = properties.find((p) => p.id === stmt.propertyId);
      if (!prop) continue;

      if (prop.propertyType === "object" && stmt.objectId) {
        const target = instances.find((i) => i.id === stmt.objectId);
        object.push({ statement: stmt, property: prop, target });
      } else if (prop.propertyType === "datatype" && stmt.valueLiteral) {
        datatype.push({ statement: stmt, property: prop });
      }
    }

    return { objectStatements: object, datatypeStatements: datatype };
  }, [outgoingStatements, properties, instances]);

  useEffect(() => {
    if (instance) {
      setLocalLabel(instance.label);
      setLocalDescription(instance.description || "");
      setShowAddStatement(false);
    }
  }, [instance?.id]);

  const handleLabelChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value;
      setLocalLabel(value);
      if (labelTimer.current) {
        clearTimeout(labelTimer.current);
      }
      labelTimer.current = setTimeout(() => {
        if (instance) {
          onUpdate(instance.id, { label: value });
        }
      }, 500);
    },
    [instance, onUpdate]
  );

  const handleDescriptionChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const value = e.target.value;
      setLocalDescription(value);
      if (descriptionTimer.current) {
        clearTimeout(descriptionTimer.current);
      }
      descriptionTimer.current = setTimeout(() => {
        if (instance) {
          onUpdate(instance.id, { description: value });
        }
      }, 500);
    },
    [instance, onUpdate]
  );

  const handleClose = useCallback(() => {
    if (descriptionTimer.current) {
      clearTimeout(descriptionTimer.current);
      descriptionTimer.current = null;
    }
    if (labelTimer.current) {
      clearTimeout(labelTimer.current);
      labelTimer.current = null;
    }
    if (instance) {
      const updates: Partial<Instance> = {};
      if (localLabel !== instance.label) updates.label = localLabel;
      if (localDescription !== (instance.description || ""))
        updates.description = localDescription;
      if (Object.keys(updates).length > 0) {
        onUpdate(instance.id, updates);
      }
    }
    onClose();
  }, [instance, localLabel, localDescription, onUpdate, onClose]);

  // Escape to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isTyping =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable;
      if (e.key === "Escape" && !isTyping) {
        handleClose();
      }
    };
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, handleClose]);

  if (!instance) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 z-40 bg-black/20 backdrop-blur-[2px] transition-opacity duration-300 ${
          isOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
        onClick={handleClose}
      />

      {/* Panel */}
      <div
        className={`fixed right-0 top-0 h-full w-[360px] z-50 bg-[#1a1a24]/95 backdrop-blur-xl border-l border-[#2a2a3a] flex flex-col transition-transform duration-300 ease-out ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {/* Header */}
        <div className="flex items-start justify-between px-5 pt-5 pb-4 border-b border-[#2a2a3a]">
          <div className="flex flex-col gap-1.5 min-w-0 flex-1">
            <span className="text-[10px] uppercase tracking-widest font-semibold text-white/40">
              Instance Details
            </span>
            <input
              type="text"
              value={localLabel}
              onChange={handleLabelChange}
              className="w-full bg-transparent text-sm font-medium text-white/90 leading-relaxed outline-none border-b border-transparent focus:border-white/20 transition-colors"
            />
            {instanceClass && (
              <span
                className="inline-flex self-start items-center gap-1.5 text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded border bg-white/5"
                style={{
                  color: instanceClass.color || "#888",
                  borderColor: instanceClass.color
                    ? `${instanceClass.color}40`
                    : "#2a2a3a",
                }}
              >
                {instanceClass.icon && (
                  <span className="text-[10px]">{instanceClass.icon}</span>
                )}
                {instanceClass.label}
              </span>
            )}
          </div>
          <button
            onClick={handleClose}
            className="shrink-0 ml-3 w-7 h-7 rounded-full bg-white/5 hover:bg-white/10 text-white/50 hover:text-white/80 flex items-center justify-center transition-colors cursor-pointer"
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-5 py-5 flex flex-col gap-6">
          {/* Description */}
          <div className="flex flex-col gap-2">
            <label className="text-[10px] uppercase tracking-widest font-semibold text-white/40">
              Description
            </label>
            <textarea
              value={localDescription}
              onChange={handleDescriptionChange}
              placeholder="Add a description..."
              rows={4}
              className="w-full resize-none rounded-lg border border-[#2a2a3a] bg-[#0f0f13]/80 px-3 py-2.5 text-sm text-white/80 placeholder:text-white/20 outline-none focus:border-white/20 focus:ring-1 focus:ring-white/10 transition-colors leading-relaxed"
            />
          </div>

          {/* Object Properties (outgoing links) */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <label className="text-[10px] uppercase tracking-widest font-semibold text-white/40">
                Relationships
              </label>
              <span className="text-[10px] text-white/20">
                {objectStatements.length}
              </span>
            </div>
            {objectStatements.length === 0 ? (
              <p className="text-[11px] text-white/20 italic">
                No relationships
              </p>
            ) : (
              <div className="flex flex-col gap-1.5">
                {objectStatements.map(({ statement, property, target }) => (
                  <div
                    key={statement.id}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#0f0f13]/60 border border-[#2a2a3a]"
                  >
                    <span className="text-[11px] text-white/40 shrink-0">
                      {property.label}
                    </span>
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      className="text-white/20 shrink-0"
                    >
                      <path d="M5 12h14" />
                      <path d="m12 5 7 7-7 7" />
                    </svg>
                    <span className="text-[11px] text-white/70 truncate flex-1">
                      {target?.label || statement.objectId}
                    </span>
                    <button
                      onClick={() => onDeleteStatement(statement.id)}
                      className="w-4 h-4 rounded bg-white/5 hover:bg-red-500/20 text-white/20 hover:text-red-400 flex items-center justify-center cursor-pointer transition-colors shrink-0"
                      title="Delete statement"
                    >
                      <svg
                        width="8"
                        height="8"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                      >
                        <path d="M18 6 6 18" />
                        <path d="m6 6 12 12" />
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Datatype Properties */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <label className="text-[10px] uppercase tracking-widest font-semibold text-white/40">
                Properties
              </label>
              <span className="text-[10px] text-white/20">
                {datatypeStatements.length}
              </span>
            </div>
            {datatypeStatements.length === 0 ? (
              <p className="text-[11px] text-white/20 italic">No properties</p>
            ) : (
              <div className="flex flex-col gap-1.5">
                {datatypeStatements.map(({ statement, property }) => (
                  <div
                    key={statement.id}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#0f0f13]/60 border border-[#2a2a3a]"
                  >
                    <span className="text-[11px] text-white/40 shrink-0">
                      {property.label}
                    </span>
                    <span className="text-[11px] text-white/20">=</span>
                    <span className="text-[11px] text-white/70 truncate flex-1">
                      {statement.valueLiteral}
                    </span>
                    <button
                      onClick={() => onDeleteStatement(statement.id)}
                      className="w-4 h-4 rounded bg-white/5 hover:bg-red-500/20 text-white/20 hover:text-red-400 flex items-center justify-center cursor-pointer transition-colors shrink-0"
                      title="Delete statement"
                    >
                      <svg
                        width="8"
                        height="8"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                      >
                        <path d="M18 6 6 18" />
                        <path d="m6 6 12 12" />
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Incoming references */}
          {incomingStatements.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <label className="text-[10px] uppercase tracking-widest font-semibold text-white/40">
                  Referenced By
                </label>
                <span className="text-[10px] text-white/20">
                  {incomingStatements.length}
                </span>
              </div>
              <div className="flex flex-col gap-1.5">
                {incomingStatements.map((stmt) => {
                  const source = instances.find((i) => i.id === stmt.subjectId);
                  const prop = properties.find((p) => p.id === stmt.propertyId);
                  return (
                    <div
                      key={stmt.id}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#0f0f13]/60 border border-[#2a2a3a]"
                    >
                      <span className="text-[11px] text-white/70 truncate flex-1">
                        {source?.label || stmt.subjectId}
                      </span>
                      <span className="text-[11px] text-white/40 shrink-0">
                        {prop?.label || "relates to"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Add statement button */}
          <button
            onClick={() => setShowAddStatement(true)}
            className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-[#2a2a3a] hover:border-white/20 bg-white/[0.02] hover:bg-white/5 px-3 py-2.5 text-xs text-white/40 hover:text-white/60 transition-all cursor-pointer"
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 3v18" />
              <path d="M3 12h18" />
            </svg>
            Add Statement
          </button>
        </div>
      </div>
    </>
  );
}
