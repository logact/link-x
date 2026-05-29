"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import type { Ontology } from "../lib/ontologyTypes";

interface OntologySidebarProps {
  ontologies: Ontology[];
  activeOntologyId: string;
  onSelect: (id: string) => void;
  onCreate: (name: string) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  isOpen: boolean;
  onToggle: () => void;
}

export default function OntologySidebar({
  ontologies,
  activeOntologyId,
  onSelect,
  onCreate,
  onRename,
  onDelete,
  isOpen,
  onToggle,
}: OntologySidebarProps) {
  const [createOpen, setCreateOpen] = useState(false);
  const [createName, setCreateName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [instanceCounts, setInstanceCounts] = useState<Record<string, number>>({});
  const createInputRef = useRef<HTMLInputElement>(null);
  const editInputRef = useRef<HTMLInputElement>(null);

  const sortedOntologies = [...ontologies].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

  // Fetch instance counts per ontology
  useEffect(() => {
    const fetchCounts = async () => {
      const counts: Record<string, number> = {};
      for (const onto of ontologies) {
        try {
          const res = await fetch(`/api/ontologies/${onto.id}/instances`);
          if (res.ok) {
            const data = await res.json();
            counts[onto.id] = data.length || 0;
          }
        } catch {
          counts[onto.id] = 0;
        }
      }
      setInstanceCounts(counts);
    };
    fetchCounts();
  }, [ontologies]);

  useEffect(() => {
    if (createOpen) {
      createInputRef.current?.focus();
    }
  }, [createOpen]);

  useEffect(() => {
    if (editingId) {
      editInputRef.current?.focus();
      editInputRef.current?.select();
    }
  }, [editingId]);

  const handleCreateSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const trimmed = createName.trim();
      if (trimmed) {
        onCreate(trimmed);
        setCreateName("");
        setCreateOpen(false);
      }
    },
    [createName, onCreate]
  );

  const handleRenameSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const trimmed = editName.trim();
      if (trimmed && editingId) {
        onRename(editingId, trimmed);
        setEditingId(null);
        setEditName("");
      }
    },
    [editName, editingId, onRename]
  );

  const startRename = useCallback((ontology: Ontology) => {
    setEditingId(ontology.id);
    setEditName(ontology.label);
  }, []);

  const handleDeleteConfirm = useCallback(
    (ontologyId: string) => {
      onDelete(ontologyId);
      setConfirmDeleteId(null);
    },
    [onDelete]
  );

  // Keyboard shortcut: Cmd/Ctrl + Shift + G to toggle sidebar
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key === "G") {
        e.preventDefault();
        onToggle();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onToggle]);

  return (
    <>
      {/* Sidebar */}
      <div
        className={`relative flex flex-col h-full bg-[#1a1a24]/95 backdrop-blur-xl border-r border-[#2a2a3a] transition-all duration-300 ease-out ${
          isOpen ? "w-[240px] opacity-100" : "w-0 opacity-0 overflow-hidden"
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-4 border-b border-[#2a2a3a]">
          <div className="flex flex-col">
            <span className="text-xs font-semibold text-white/60 uppercase tracking-wider">
              Ontologies
            </span>
            <span className="text-[10px] text-white/30 mt-0.5">
              {sortedOntologies.length} workspace{sortedOntologies.length !== 1 ? "s" : ""}
            </span>
          </div>
          <button
            onClick={onToggle}
            className="w-6 h-6 rounded-md bg-white/5 hover:bg-white/10 text-white/30 hover:text-white/60 flex items-center justify-center transition-colors cursor-pointer"
            title="Collapse sidebar (Cmd+Shift+G)"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
        </div>

        {/* Ontology list */}
        <div className="flex-1 overflow-y-auto py-2 px-2 space-y-0.5">
          {sortedOntologies.map((onto) => {
            const isActive = onto.id === activeOntologyId;
            const isEditing = editingId === onto.id;
            const isConfirmingDelete = confirmDeleteId === onto.id;
            const count = instanceCounts[onto.id] ?? 0;

            return (
              <div
                key={onto.id}
                className={`group relative rounded-lg transition-colors ${
                  isActive ? "bg-white/10" : "hover:bg-white/5"
                }`}
              >
                {isEditing ? (
                  <form onSubmit={handleRenameSubmit} className="px-2 py-1.5">
                    <input
                      ref={editInputRef}
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      onBlur={handleRenameSubmit}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") {
                          setEditingId(null);
                          setEditName("");
                        }
                      }}
                      className="w-full bg-[#0f0f13] border border-[#2a2a3a] rounded-md px-2 py-1 text-xs text-white/80 outline-none focus:border-white/20"
                    />
                  </form>
                ) : isConfirmingDelete ? (
                  <div className="px-3 py-2">
                    <p className="text-[10px] text-white/50 mb-1.5">
                      Delete &quot;{onto.label}&quot;?
                    </p>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => handleDeleteConfirm(onto.id)}
                        className="text-[10px] bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/30 rounded-md px-2 py-1 cursor-pointer transition-colors"
                      >
                        Delete
                      </button>
                      <button
                        onClick={() => setConfirmDeleteId(null)}
                        className="text-[10px] bg-white/5 hover:bg-white/10 text-white/50 border border-white/10 rounded-md px-2 py-1 cursor-pointer transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={() => onSelect(onto.id)}
                    onDoubleClick={() => startRename(onto)}
                    className="w-full text-left px-3 py-2 flex items-center gap-2 cursor-pointer"
                  >
                    {/* Active indicator dot */}
                    <div
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        isActive ? "bg-sky-400" : "bg-white/10"
                      }`}
                    />
                    <span
                      className={`text-xs truncate flex-1 ${
                        isActive ? "text-white/90 font-medium" : "text-white/50"
                      }`}
                    >
                      {onto.label}
                    </span>
                    {/* Instance count */}
                    <span className="text-[10px] text-white/20 shrink-0">
                      {count}
                    </span>
                  </button>
                )}

                {/* Actions (hover, not when editing or confirming) */}
                {!isEditing && !isConfirmingDelete && (
                  <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        startRename(onto);
                      }}
                      className="w-5 h-5 rounded-md bg-white/5 hover:bg-white/10 text-white/30 hover:text-white/60 flex items-center justify-center cursor-pointer transition-colors"
                      title="Rename"
                    >
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                      </svg>
                    </button>
                    {sortedOntologies.length > 1 && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmDeleteId(onto.id);
                        }}
                        className="w-5 h-5 rounded-md bg-white/5 hover:bg-red-500/20 text-white/30 hover:text-red-400 flex items-center justify-center cursor-pointer transition-colors"
                        title="Delete"
                      >
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M18 6 6 18" />
                          <path d="m6 6 12 12" />
                        </svg>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Create new ontology */}
        <div className="border-t border-[#2a2a3a] p-3">
          {createOpen ? (
            <form onSubmit={handleCreateSubmit} className="flex flex-col gap-2">
              <input
                ref={createInputRef}
                type="text"
                value={createName}
                onChange={(e) => setCreateName(e.target.value)}
                placeholder="Ontology name..."
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setCreateOpen(false);
                    setCreateName("");
                  }
                }}
                className="w-full bg-[#0f0f13] border border-[#2a2a3a] rounded-lg px-3 py-2 text-xs text-white/80 placeholder:text-white/20 outline-none focus:border-white/20"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={!createName.trim()}
                  className="flex-1 text-xs bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/30 rounded-lg px-3 py-1.5 cursor-pointer transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  Create
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCreateOpen(false);
                    setCreateName("");
                  }}
                  className="text-xs bg-white/5 hover:bg-white/10 text-white/50 border border-white/10 rounded-lg px-3 py-1.5 cursor-pointer transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <button
              onClick={() => setCreateOpen(true)}
              className="w-full flex items-center justify-center gap-2 rounded-lg border border-dashed border-[#2a2a3a] hover:border-white/20 bg-white/[0.02] hover:bg-white/5 px-3 py-2.5 text-xs text-white/40 hover:text-white/60 transition-all cursor-pointer"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3v18" />
                <path d="M3 12h18" />
              </svg>
              New Ontology
            </button>
          )}
        </div>
      </div>

      {/* Collapsed state: toggle button */}
      {!isOpen && (
        <div className="absolute top-4 left-4 z-20">
          <button
            onClick={onToggle}
            className="w-8 h-8 rounded-full bg-[#1a1a24]/90 backdrop-blur-md border border-[#2a2a3a] text-white/40 hover:text-white/70 flex items-center justify-center transition-colors cursor-pointer shadow-lg"
            title="Open sidebar (Cmd+Shift+G)"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        </div>
      )}
    </>
  );
}
