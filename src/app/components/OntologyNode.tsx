"use client";

import { memo } from "react";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";

export interface OntologyNodeData extends Record<string, unknown> {
  label: string;
  instanceId: string;
  classId: string;
  classColor: string;
  classIcon?: string;
  classLabel: string;
  description?: string;
  isDimmed?: boolean;
  isHighlighted?: boolean;
  hasSubgraph?: boolean;
  onDelete?: () => void;
  onEdit?: () => void;
}

export type OntologyAppNode = Node<OntologyNodeData>;

function OntologyNode({ data, selected }: NodeProps<OntologyAppNode>) {
  const dimmed = data.isDimmed;
  const highlighted = data.isHighlighted;
  const borderColor = data.classColor || "#666";

  return (
    <div
      className={`
        relative rounded-xl border bg-[#1a1a24]/90 backdrop-blur-sm
        px-4 py-3 min-w-[200px] max-w-[300px]
        transition-all duration-300 ease-out cursor-pointer
        ${selected || highlighted ? "ring-2 ring-white/30 scale-105" : "hover:scale-[1.02]"}
        ${dimmed ? "opacity-15 blur-[1px] scale-95" : "opacity-100"}
      `}
      style={{
        borderLeftWidth: "4px",
        borderLeftColor: borderColor,
        borderTopColor: "#2a2a3a",
        borderRightColor: "#2a2a3a",
        borderBottomColor: "#2a2a3a",
      }}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!w-3 !h-3 !-top-1.5 !bg-white/40 !border-2 !border-white/20"
      />

      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-white/90 leading-relaxed truncate">
            {data.label}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {data.classIcon && (
            <span className="text-[10px]">{data.classIcon}</span>
          )}
          <span className="text-[10px] text-white/40 bg-white/5 px-1.5 py-0.5 rounded">
            {data.classLabel}
          </span>
          {data.hasSubgraph && (
            <span className="w-2 h-2 rounded-full bg-white/30 ml-1" title="Has subgraph" />
          )}
        </div>
        {data.description && (
          <span className="text-[11px] text-white/30 truncate mt-0.5">
            {data.description}
          </span>
        )}
      </div>

      <Handle
        type="source"
        position={Position.Bottom}
        className="!w-3 !h-3 !-bottom-1.5 !bg-white/40 !border-2 !border-white/20"
      />

      {/* Edit button */}
      {selected && data.onEdit && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            data.onEdit?.();
          }}
          className="absolute -top-2 -left-2 w-5 h-5 rounded-full bg-white/20 hover:bg-white/30 text-white text-xs flex items-center justify-center cursor-pointer border border-white/20 shadow-lg transition-colors"
          title="Edit node"
        >
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
          </svg>
        </button>
      )}

      {/* Delete button */}
      {selected && data.onDelete && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            data.onDelete?.();
          }}
          className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-red-500/80 hover:bg-red-500 text-white text-xs flex items-center justify-center cursor-pointer border border-red-400/50 shadow-lg transition-colors"
          title="Delete node"
        >
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </svg>
        </button>
      )}
    </div>
  );
}

export default memo(OntologyNode);
