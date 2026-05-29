import { NextResponse } from "next/server";
import { getAllGraphs } from "../../lib/db";
import {
  createOntology,
  createClass,
  createProperty,
  createInstance,
  createStatement,
  getOntologyRegistry,
  saveOntologyRegistry,
} from "../../lib/ontologyDb";
import type { Graph, Subgraph } from "../../lib/db";

const NODE_TYPE_MAP: Record<string, { label: string; color: string }> = {
  ambiguous: { label: "Ambiguous Thought", color: "#7c3aed" },
  idea: { label: "Idea", color: "#d97706" },
  plan: { label: "Plan", color: "#0284c7" },
  doc: { label: "Document", color: "#64748b" },
  action: { label: "Action", color: "#059669" },
};

export async function POST() {
  try {
    const graphs = getAllGraphs();
    const ontologyIds: string[] = [];

    for (const graph of graphs) {
      // 1. Create ontology with graph.name
      const ontology = createOntology(
        graph.name,
        `Migrated from legacy graph: ${graph.name}`
      );
      ontologyIds.push(ontology.id);

      // 2. Create classes from unique node types
      const nodeTypes = new Set<string>();
      for (const node of graph.nodes) {
        const type = String((node as Record<string, unknown>).type ?? "ambiguous").toLowerCase();
        nodeTypes.add(type);
      }

      const classMap = new Map<string, string>(); // type -> classId
      for (const type of nodeTypes) {
        const mapped = NODE_TYPE_MAP[type] ?? {
          label: type.charAt(0).toUpperCase() + type.slice(1),
          color: "#64748b",
        };
        const cls = createClass(
          ontology.id,
          mapped.label,
          `Auto-migrated class for ${type} nodes`,
          undefined,
          mapped.color
        );
        classMap.set(type, cls.id);
      }

      // Ensure a fallback class exists
      const defaultClassId =
        classMap.get("ambiguous") ??
        classMap.get("idea") ??
        Array.from(classMap.values())[0];

      // 3. Create properties from unique edge labels
      const edgeLabels = new Set<string>();
      for (const edge of graph.edges) {
        const label = edge.label ? String(edge.label) : undefined;
        if (label) edgeLabels.add(label);
      }
      // Also add a default "contains" property for subgraphs
      edgeLabels.add("contains");

      const propertyMap = new Map<string, string>(); // label -> propertyId
      for (const label of edgeLabels) {
        const prop = createProperty(
          ontology.id,
          label,
          "object",
          `Auto-migrated property for ${label} relations`
        );
        propertyMap.set(label, prop.id);
      }

      // 4. Create instances from nodes with positions preserved
      const instanceMap = new Map<string, string>(); // nodeId -> instanceId
      for (const rawNode of graph.nodes) {
        const node = rawNode as Record<string, unknown>;
        const nodeData = (node.data as Record<string, unknown>) ?? {};
        const type = String(node.type ?? "ambiguous").toLowerCase();
        const classId = classMap.get(type) ?? defaultClassId;
        const position = node.position as { x: number; y: number } | undefined;
        const instance = createInstance(
          ontology.id,
          String(nodeData.label ?? nodeData.text ?? "Untitled"),
          classId,
          nodeData.description as string | undefined,
          position ? { x: position.x, y: position.y } : undefined
        );
        instanceMap.set(String(node.id), instance.id);
      }

      // 5. Create statements from edges
      for (const rawEdge of graph.edges) {
        const edge = rawEdge as Record<string, unknown>;
        const subjectId = instanceMap.get(String(edge.source));
        const objectId = instanceMap.get(String(edge.target));
        if (!subjectId || !objectId) continue;

        const propLabel = edge.label ? String(edge.label) : "relatesTo";
        const propertyId = propertyMap.get(propLabel) ?? propertyMap.get("contains");
        if (!propertyId) continue;

        createStatement(ontology.id, subjectId, propertyId, objectId);
      }

      // 6. For subgraphs: create contains statements
      if (graph.subgraphs) {
        for (const [subgraphId, subgraph] of Object.entries(graph.subgraphs)) {
          const sg = subgraph as Subgraph;
          const parentNodeId = instanceMap.get(subgraphId);
          if (!parentNodeId) continue;

          const containsPropId = propertyMap.get("contains");
          if (!containsPropId) continue;

          for (const rawChild of sg.nodes) {
            const childNode = rawChild as Record<string, unknown>;
            const childInstanceId = instanceMap.get(String(childNode.id));
            if (childInstanceId) {
              createStatement(
                ontology.id,
                parentNodeId,
                containsPropId,
                childInstanceId
              );
            }
          }
        }
      }
    }

    // Update registry with first migrated ontology if none active
    const registry = getOntologyRegistry();
    if (registry) {
      saveOntologyRegistry(registry);
    }

    return NextResponse.json({
      migrated: graphs.length,
      ontologyIds,
    });
  } catch (error) {
    console.error("Error migrating graphs:", error);
    return NextResponse.json(
      { error: "Failed to migrate graphs" },
      { status: 500 }
    );
  }
}
