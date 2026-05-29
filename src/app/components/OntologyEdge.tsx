"use client";

import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath, type EdgeProps } from "@xyflow/react";

export interface OntologyEdgeData extends Record<string, unknown> {
  propertyId?: string;
  statementId?: string;
  onDelete?: (id: string) => void;
}

export default function OntologyEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  selected,
  data,
  label,
  style,
  markerEnd,
}: EdgeProps) {
  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  const onDelete = () => {
    if (data?.onDelete) {
      (data.onDelete as (id: string) => void)(id);
    }
  };

  return (
    <>
      <BaseEdge
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          ...style,
          strokeWidth: selected ? 3 : (style?.strokeWidth as number) ?? 2,
        }}
        interactionWidth={20}
      />
      <EdgeLabelRenderer>
        <div
          style={{
            position: "absolute",
            transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
            pointerEvents: "all",
          }}
          className="nodrag nopan"
        >
          {/* Edge label */}
          {label && (
            <div className="flex flex-col items-center gap-1">
              <span
                className="text-[11px] text-white/60 px-2 py-0.5 rounded bg-[#0f0f13]/90 border border-white/10 whitespace-nowrap"
                title={label as string}
              >
                {label}
              </span>
              {selected && (
                <button
                  onClick={onDelete}
                  className="w-5 h-5 rounded-full bg-red-500/90 hover:bg-red-400 text-white text-xs flex items-center justify-center cursor-pointer transition-colors shadow-sm"
                  title="Delete edge"
                >
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M18 6 6 18" />
                    <path d="m6 6 12 12" />
                  </svg>
                </button>
              )}
            </div>
          )}
          {/* Delete button when there's no label */}
          {!label && selected && (
            <button
              onClick={onDelete}
              className="w-5 h-5 rounded-full bg-red-500/90 hover:bg-red-400 text-white text-xs flex items-center justify-center cursor-pointer transition-colors shadow-sm"
              title="Delete edge"
            >
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            </button>
          )}
        </div>
      </EdgeLabelRenderer>
    </>
  );
}
