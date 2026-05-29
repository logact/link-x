"use client";

import { useState, useMemo, useCallback } from "react";
import type { OntologyClass } from "../lib/ontologyTypes";

interface ClassHierarchyPanelProps {
  classes: OntologyClass[];
  onSelectClass: (id: string) => void;
  selectedClassId?: string;
}

interface TreeNode {
  class: OntologyClass;
  children: TreeNode[];
}

function buildClassTree(classes: OntologyClass[]): TreeNode[] {
  const byId = new Map<string, OntologyClass>();
  const childrenByParent = new Map<string, OntologyClass[]>();

  classes.forEach((c) => {
    byId.set(c.id, c);
    if (c.superclassId) {
      const siblings = childrenByParent.get(c.superclassId) || [];
      siblings.push(c);
      childrenByParent.set(c.superclassId, siblings);
    }
  });

  const roots = classes.filter((c) => !c.superclassId || !byId.has(c.superclassId));

  function buildNode(cls: OntologyClass): TreeNode {
    const children = childrenByParent.get(cls.id) || [];
    return {
      class: cls,
      children: children.map(buildNode),
    };
  }

  return roots.map(buildNode);
}

function TreeItem({
  node,
  selectedClassId,
  onSelectClass,
  depth,
}: {
  node: TreeNode;
  selectedClassId?: string;
  onSelectClass: (id: string) => void;
  depth: number;
}) {
  const [expanded, setExpanded] = useState(true);
  const isSelected = node.class.id === selectedClassId;
  const hasChildren = node.children.length > 0;

  const toggleExpanded = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      setExpanded((prev) => !prev);
    },
    []
  );

  return (
    <div>
      <button
        onClick={() => onSelectClass(node.class.id)}
        className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-left transition-colors cursor-pointer ${
          isSelected
            ? "bg-white/10 text-white/90"
            : "text-white/50 hover:bg-white/5 hover:text-white/70"
        }`}
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
      >
        {/* Expand/collapse chevron */}
        {hasChildren ? (
          <span
            onClick={toggleExpanded}
            className="w-3 h-3 flex items-center justify-center text-white/30 hover:text-white/60 shrink-0 cursor-pointer"
          >
            <svg
              width="10"
              height="10"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{
                transform: expanded ? "rotate(90deg)" : "rotate(0deg)",
                transition: "transform 0.15s",
              }}
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
          </span>
        ) : (
          <span className="w-3 shrink-0" />
        )}

        {/* Color indicator */}
        <span
          className="w-2.5 h-2.5 rounded-full shrink-0"
          style={{ backgroundColor: node.class.color || "#666" }}
        />

        {/* Class icon */}
        {node.class.icon && (
          <span className="text-[10px] shrink-0">{node.class.icon}</span>
        )}

        {/* Label */}
        <span className="text-xs truncate">{node.class.label}</span>
      </button>

      {/* Children */}
      {expanded &&
        node.children.map((child) => (
          <TreeItem
            key={child.class.id}
            node={child}
            selectedClassId={selectedClassId}
            onSelectClass={onSelectClass}
            depth={depth + 1}
          />
        ))}
    </div>
  );
}

export default function ClassHierarchyPanel({
  classes,
  onSelectClass,
  selectedClassId,
}: ClassHierarchyPanelProps) {
  const tree = useMemo(() => buildClassTree(classes), [classes]);

  return (
    <div className="flex flex-col h-full bg-[#1a1a24]/95 backdrop-blur-xl border-l border-[#2a2a3a]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#2a2a3a]">
        <span className="text-xs font-semibold text-white/60 uppercase tracking-wider">
          Classes
        </span>
        <span className="text-[10px] text-white/30">{classes.length} total</span>
      </div>

      {/* Tree */}
      <div className="flex-1 overflow-y-auto py-2">
        {tree.length === 0 ? (
          <div className="px-4 py-8 text-center">
            <p className="text-xs text-white/20">No classes defined</p>
          </div>
        ) : (
          tree.map((node) => (
            <TreeItem
              key={node.class.id}
              node={node}
              selectedClassId={selectedClassId}
              onSelectClass={onSelectClass}
              depth={0}
            />
          ))
        )}
      </div>
    </div>
  );
}
