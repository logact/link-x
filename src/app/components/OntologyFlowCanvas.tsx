"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useRef,
} from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  addEdge,
  type Connection,
  type Edge,
  type Node,
  type ReactFlowInstance,
  BackgroundVariant,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import OntologyNode from "./OntologyNode";
import type { OntologyNodeData } from "./OntologyNode";
import OntologyEdge from "./OntologyEdge";
import type { OntologyEdgeData } from "./OntologyEdge";
import OntologySidebar from "./OntologySidebar";
import InstanceDetailPanel from "./InstanceDetailPanel";
import QuickCaptureOntology from "./QuickCaptureOntology";
import ClassHierarchyPanel from "./ClassHierarchyPanel";
import StatementCreator from "./StatementCreator";
import type {
  Ontology,
  OntologyClass,
  OntologyProperty,
  Instance,
  Statement,
  GraphNode,
  GraphEdge,
  OntologyGraphData,
} from "../lib/ontologyTypes";

type AppNode = Node<OntologyNodeData>;
type AppEdge = Edge<OntologyEdgeData>;

const nodeTypes = {
  ontology: OntologyNode,
};

const edgeTypes = {
  ontology: OntologyEdge,
};

interface OntologyFlowCanvasProps {
  ontologyId: string;
  onUpdateInstancePosition: (id: string, x: number, y: number) => void;
}

export default function OntologyFlowCanvas({
  ontologyId,
  onUpdateInstancePosition,
}: OntologyFlowCanvasProps) {
  const [reactFlowInstance, setReactFlowInstance] = useState<ReactFlowInstance<AppNode, AppEdge> | null>(null);

  // ---- Ontology data ----
  const [ontologies, setOntologies] = useState<Ontology[]>([]);
  const [activeOntologyId, setActiveOntologyId] = useState(ontologyId);
  const [classes, setClasses] = useState<OntologyClass[]>([]);
  const [properties, setProperties] = useState<OntologyProperty[]>([]);
  const [instances, setInstances] = useState<Instance[]>([]);
  const [statements, setStatements] = useState<Statement[]>([]);

  // ---- Graph state ----
  const [nodes, setNodes, onNodesChange] = useNodesState<AppNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<AppEdge>([]);

  // ---- UI state ----
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [detailInstanceId, setDetailInstanceId] = useState<string | null>(null);
  const [focusNodeId, setFocusNodeId] = useState<string | null>(null);
  const [selectedClassId, setSelectedClassId] = useState<string | undefined>();
  const [statementCreatorOpen, setStatementCreatorOpen] = useState(false);
  const [statementCreatorSubject, setStatementCreatorSubject] = useState<Instance | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const positionUpdateTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingPositions = useRef<Map<string, { x: number; y: number }>>(new Map());

  // ---- Fetch ontologies list ----
  const fetchOntologies = useCallback(async () => {
    try {
      const res = await fetch("/api/ontologies");
      if (res.ok) {
        const data = await res.json();
        setOntologies(data.ontologies || []);
      }
    } catch (err) {
      console.error("Failed to fetch ontologies:", err);
    }
  }, []);

  // ---- Fetch graph data ----
  const fetchGraphData = useCallback(async (id: string) => {
    setIsLoading(true);
    try {
      const [graphRes, classesRes, propertiesRes, instancesRes, statementsRes] = await Promise.all([
        fetch(`/api/ontologies/${id}/graph`),
        fetch(`/api/ontologies/${id}/classes`),
        fetch(`/api/ontologies/${id}/properties`),
        fetch(`/api/ontologies/${id}/instances`),
        fetch(`/api/ontologies/${id}/statements`),
      ]);

      if (graphRes.ok) {
        const graphData: OntologyGraphData = await graphRes.json();
        const mappedNodes: AppNode[] = graphData.nodes.map((n: GraphNode) => ({
          id: n.id,
          type: n.type,
          position: n.position,
          data: n.data,
        }));
        const mappedEdges: AppEdge[] = graphData.edges.map((e: GraphEdge) => ({
          id: e.id,
          source: e.source,
          target: e.target,
          label: e.label,
          type: e.type,
          animated: e.animated,
          style: e.style,
          labelStyle: e.labelStyle,
          labelBgStyle: e.labelBgStyle,
          labelBgPadding: e.labelBgPadding,
          labelBgBorderRadius: e.labelBgBorderRadius,
          data: e.data,
        }));
        setNodes(mappedNodes);
        setEdges(mappedEdges);
      }

      if (classesRes.ok) {
        const classesData = await classesRes.json();
        setClasses(classesData.classes || []);
      }
      if (propertiesRes.ok) {
        const propertiesData = await propertiesRes.json();
        setProperties(propertiesData.properties || []);
      }
      if (instancesRes.ok) {
        const instancesData = await instancesRes.json();
        setInstances(instancesData.instances || []);
      }
      if (statementsRes.ok) {
        const statementsData = await statementsRes.json();
        setStatements(statementsData.statements || []);
      }
    } catch (err) {
      console.error("Failed to fetch graph data:", err);
    } finally {
      setIsLoading(false);
    }
  }, [setNodes, setEdges]);

  // Initial load
  useEffect(() => {
    fetchOntologies();
    fetchGraphData(ontologyId);
  }, [ontologyId, fetchOntologies, fetchGraphData]);

  // Re-fetch when active ontology changes
  useEffect(() => {
    if (activeOntologyId !== ontologyId) {
      fetchGraphData(activeOntologyId);
    }
  }, [activeOntologyId, ontologyId, fetchGraphData]);

  // ---- Focus mode: compute highlighted nodes/edges ----
  const { highlightedNodeIds, highlightedEdgeIds } = useMemo(() => {
    if (!focusNodeId) {
      return { highlightedNodeIds: new Set<string>(), highlightedEdgeIds: new Set<string>() };
    }

    const nodeIds = new Set<string>();
    const edgeIds = new Set<string>();

    nodeIds.add(focusNodeId);

    // Depth 1: direct connections
    edges.forEach((edge) => {
      if (edge.source === focusNodeId) {
        nodeIds.add(edge.target);
        edgeIds.add(edge.id);
      }
      if (edge.target === focusNodeId) {
        nodeIds.add(edge.source);
        edgeIds.add(edge.id);
      }
    });

    // Depth 2: neighbors of direct connections
    const depth1Nodes = Array.from(nodeIds);
    depth1Nodes.forEach((nodeId) => {
      if (nodeId === focusNodeId) return;
      edges.forEach((edge) => {
        if (edge.source === nodeId && !nodeIds.has(edge.target)) {
          nodeIds.add(edge.target);
          edgeIds.add(edge.id);
        }
        if (edge.target === nodeId && !nodeIds.has(edge.source)) {
          nodeIds.add(edge.source);
          edgeIds.add(edge.id);
        }
      });
    });

    return { highlightedNodeIds: nodeIds, highlightedEdgeIds: edgeIds };
  }, [focusNodeId, edges]);

  // ---- Debounced position save ----
  const queuePositionUpdate = useCallback(
    (id: string, x: number, y: number) => {
      pendingPositions.current.set(id, { x, y });

      if (positionUpdateTimer.current) {
        clearTimeout(positionUpdateTimer.current);
      }

      positionUpdateTimer.current = setTimeout(() => {
        pendingPositions.current.forEach((pos, instanceId) => {
          onUpdateInstancePosition(instanceId, pos.x, pos.y);
        });
        pendingPositions.current.clear();
      }, 500);
    },
    [onUpdateInstancePosition]
  );

  // ---- Node drag end ----
  const onNodeDragStop = useCallback(
    (_: React.MouseEvent, node: AppNode) => {
      queuePositionUpdate(node.id, node.position.x, node.position.y);
    },
    [queuePositionUpdate]
  );

  // ---- Delete edge ----
  const handleDeleteEdge = useCallback(
    async (edgeId: string) => {
      const edge = edges.find((e) => e.id === edgeId);
      const stmtId = edge?.data?.statementId;
      if (stmtId) {
        try {
          await fetch(`/api/ontologies/${activeOntologyId}/statements/${stmtId}`, {
            method: "DELETE",
          });
          setStatements((prev) => prev.filter((s) => s.id !== stmtId));
        } catch (err) {
          console.error("Failed to delete statement:", err);
        }
      }
      setEdges((eds) => eds.filter((e) => e.id !== edgeId));
    },
    [edges, activeOntologyId, setEdges]
  );

  // ---- Delete selected nodes ----
  const handleDeleteSelected = useCallback(async () => {
    const selectedNodeIds = new Set(nodes.filter((n) => n.selected).map((n) => n.id));
    const selectedEdgeIds = new Set(edges.filter((e) => e.selected).map((e) => e.id));

    if (selectedNodeIds.size === 0 && selectedEdgeIds.size === 0) return;

    if (selectedNodeIds.size > 0) {
      for (const id of selectedNodeIds) {
        try {
          await fetch(`/api/ontologies/${activeOntologyId}/instances/${id}`, {
            method: "DELETE",
          });
        } catch (err) {
          console.error("Failed to delete instance:", err);
        }
      }

      setInstances((prev) => prev.filter((i) => !selectedNodeIds.has(i.id)));
      setNodes((nds) => nds.filter((n) => !selectedNodeIds.has(n.id)));
      setEdges((eds) =>
        eds.filter(
          (e) => !selectedNodeIds.has(e.source) && !selectedNodeIds.has(e.target)
        )
      );
      setFocusNodeId(null);
      if (detailInstanceId && selectedNodeIds.has(detailInstanceId)) {
        setDetailInstanceId(null);
      }
    } else if (selectedEdgeIds.size > 0) {
      for (const edgeId of selectedEdgeIds) {
        const edge = edges.find((e) => e.id === edgeId);
        const stmtId = edge?.data?.statementId;
        if (stmtId) {
          try {
            await fetch(`/api/ontologies/${activeOntologyId}/statements/${stmtId}`, {
              method: "DELETE",
            });
            setStatements((prev) => prev.filter((s) => s.id !== stmtId));
          } catch (err) {
            console.error("Failed to delete statement:", err);
          }
        }
      }
      setEdges((eds) => eds.filter((e) => !selectedEdgeIds.has(e.id)));
    }
  }, [nodes, edges, activeOntologyId, detailInstanceId, setNodes, setEdges]);

  // ---- Detail panel ----
  const handleOpenDetail = useCallback((nodeId: string) => {
    setDetailInstanceId(nodeId);
  }, []);

  const handleCloseDetail = useCallback(() => {
    setDetailInstanceId(null);
  }, []);

  const handleUpdateInstance = useCallback(
    async (id: string, updates: Partial<Instance>) => {
      try {
        const res = await fetch(`/api/ontologies/${activeOntologyId}/instances/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(updates),
        });
        if (res.ok) {
          const updated = await res.json();
          setInstances((prev) =>
            prev.map((i) => (i.id === id ? { ...i, ...updated } : i))
          );
          if (updates.label) {
            setNodes((nds) =>
              nds.map((n) =>
                n.id === id
                  ? { ...n, data: { ...n.data, label: updates.label ?? n.data.label } }
                  : n
              )
            );
          }
        }
      } catch (err) {
        console.error("Failed to update instance:", err);
      }
    },
    [activeOntologyId, setNodes]
  );

  // ---- Create statement ----
  const handleCreateStatement = useCallback(
    async (stmt: Partial<Statement>) => {
      try {
        const res = await fetch(`/api/ontologies/${activeOntologyId}/statements`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(stmt),
        });
        if (res.ok) {
          const newStatement = await res.json();
          setStatements((prev) => [...prev, newStatement]);

          const prop = properties.find((p) => p.id === stmt.propertyId);
          const newEdge: AppEdge = {
            id: `edge-${stmt.subjectId}-${stmt.objectId || stmt.valueLiteral}-${Date.now()}`,
            source: stmt.subjectId!,
            target: stmt.objectId || stmt.subjectId!,
            label: prop?.label || "relates to",
            type: "ontology",
            animated: false,
            style: { stroke: "#555", strokeWidth: 2 },
            labelStyle: { fill: "#888", fontSize: 11 },
            labelBgStyle: { fill: "#0f0f13" },
            labelBgPadding: [4, 4] as [number, number],
            labelBgBorderRadius: 4,
            data: {
              propertyId: stmt.propertyId!,
              statementId: newStatement.id,
              onDelete: handleDeleteEdge,
            },
          };
          setEdges((eds) => [...eds, newEdge]);
        }
      } catch (err) {
        console.error("Failed to create statement:", err);
      }
    },
    [activeOntologyId, properties, setEdges, handleDeleteEdge]
  );

  // ---- Delete statement ----
  const handleDeleteStatement = useCallback(
    async (id: string) => {
      try {
        await fetch(`/api/ontologies/${activeOntologyId}/statements/${id}`, {
          method: "DELETE",
        });
        setStatements((prev) => prev.filter((s) => s.id !== id));
        setEdges((eds) => eds.filter((e) => e.data?.statementId !== id));
      } catch (err) {
        console.error("Failed to delete statement:", err);
      }
    },
    [activeOntologyId, setEdges]
  );

  // ---- Keyboard shortcuts ----
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isTyping =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable;
      if (isTyping) return;

      if (e.key === "Escape") {
        e.preventDefault();
        setDetailInstanceId(null);
        setStatementCreatorOpen(false);
        setFocusNodeId(null);
        return;
      }

      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        handleDeleteSelected();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleDeleteSelected]);

  // ---- Apply dimming/highlighting + callbacks ----
  const visibleNodes = useMemo(() => {
    return nodes.map((node) => ({
      ...node,
      data: {
        ...node.data,
        isDimmed: focusNodeId ? !highlightedNodeIds.has(node.id) : false,
        isHighlighted: focusNodeId ? node.id === focusNodeId : false,
        onDelete: node.selected ? handleDeleteSelected : undefined,
        onEdit: node.selected ? () => handleOpenDetail(node.id) : undefined,
      },
    }));
  }, [nodes, focusNodeId, highlightedNodeIds, handleDeleteSelected, handleOpenDetail]);

  const visibleEdges = useMemo(() => {
    return edges.map((edge) => ({
      ...edge,
      animated: focusNodeId ? highlightedEdgeIds.has(edge.id) : false,
      style: {
        ...edge.style,
        opacity: focusNodeId ? (highlightedEdgeIds.has(edge.id) ? 1 : 0.1) : 0.6,
        stroke: focusNodeId && highlightedEdgeIds.has(edge.id) ? "#fff" : "#555",
      },
      data: {
        ...edge.data,
        onDelete: handleDeleteEdge,
      },
    }));
  }, [edges, focusNodeId, highlightedEdgeIds, handleDeleteEdge]);

  // ---- Node click: focus mode ----
  const onNodeClick = useCallback((_: React.MouseEvent, node: AppNode) => {
    setFocusNodeId((prev) => (prev === node.id ? null : node.id));
  }, []);

  const onPaneClick = useCallback(() => {
    setFocusNodeId(null);
  }, []);

  const handleResetView = useCallback(() => {
    setFocusNodeId(null);
    reactFlowInstance?.fitView({ duration: 500, padding: 0.2 });
  }, [reactFlowInstance]);

  // ---- Connection creation ----
  const onConnect = useCallback(
    async (connection: Connection) => {
      if (!connection.source || !connection.target) return;

      let defaultProp = properties.find((p) => p.label.toLowerCase() === "relates to");
      if (!defaultProp) {
        defaultProp = properties.find((p) => p.propertyType === "object");
      }

      if (defaultProp) {
        try {
          const res = await fetch(`/api/ontologies/${activeOntologyId}/statements`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              subjectId: connection.source,
              propertyId: defaultProp.id,
              objectId: connection.target,
            }),
          });
          if (res.ok) {
            const newStatement = await res.json();
            setStatements((prev) => [...prev, newStatement]);

            const newEdge: AppEdge = {
              ...connection,
              id: `edge-${connection.source}-${connection.target}-${Date.now()}`,
              label: defaultProp.label,
              type: "ontology",
              animated: false,
              style: { stroke: "#555", strokeWidth: 2 },
              labelStyle: { fill: "#888", fontSize: 11 },
              labelBgStyle: { fill: "#0f0f13" },
              labelBgPadding: [4, 4] as [number, number],
              labelBgBorderRadius: 4,
              data: {
                propertyId: defaultProp.id,
                statementId: newStatement.id,
                onDelete: handleDeleteEdge,
              },
            };
            setEdges((eds) => addEdge(newEdge, eds));
          }
        } catch (err) {
          console.error("Failed to create statement:", err);
        }
      } else {
        const newEdge: AppEdge = {
          ...connection,
          id: `edge-${connection.source}-${connection.target}-${Date.now()}`,
          label: "relates to",
          type: "ontology",
          animated: false,
          style: { stroke: "#555", strokeWidth: 2 },
          labelStyle: { fill: "#888", fontSize: 11 },
          labelBgStyle: { fill: "#0f0f13" },
          labelBgPadding: [4, 4] as [number, number],
          labelBgBorderRadius: 4,
          data: {
            propertyId: "",
            statementId: "",
            onDelete: handleDeleteEdge,
          },
        };
        setEdges((eds) => addEdge(newEdge, eds));
      }
    },
    [activeOntologyId, properties, setEdges, handleDeleteEdge]
  );

  // ---- Sidebar handlers ----
  const handleSelectOntology = useCallback((id: string) => {
    setActiveOntologyId(id);
    setFocusNodeId(null);
    setDetailInstanceId(null);
  }, []);

  const handleCreateOntology = useCallback(
    async (name: string) => {
      try {
        const res = await fetch("/api/ontologies", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            label: name,
            baseUri: `http://example.org/${name.toLowerCase().replace(/\s+/g, "-")}`,
          }),
        });
        if (res.ok) {
          const newOntology = await res.json();
          setOntologies((prev) => [...prev, newOntology]);
          setActiveOntologyId(newOntology.id);
        }
      } catch (err) {
        console.error("Failed to create ontology:", err);
      }
    },
    []
  );

  const handleRenameOntology = useCallback(
    async (id: string, name: string) => {
      try {
        const res = await fetch(`/api/ontologies/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ label: name }),
        });
        if (res.ok) {
          setOntologies((prev) =>
            prev.map((o) => (o.id === id ? { ...o, label: name } : o))
          );
        }
      } catch (err) {
        console.error("Failed to rename ontology:", err);
      }
    },
    []
  );

  const handleDeleteOntology = useCallback(
    async (id: string) => {
      try {
        await fetch(`/api/ontologies/${id}`, { method: "DELETE" });
        setOntologies((prev) => {
          const filtered = prev.filter((o) => o.id !== id);
          if (filtered.length > 0 && activeOntologyId === id) {
            setActiveOntologyId(filtered[0].id);
          }
          return filtered;
        });
      } catch (err) {
        console.error("Failed to delete ontology:", err);
      }
    },
    [activeOntologyId]
  );

  // ---- QuickCapture handlers ----
  const handleCreateInstance = useCallback(
    async (label: string, classId: string) => {
      try {
        const position = reactFlowInstance
          ? reactFlowInstance.screenToFlowPosition({
              x: typeof window !== "undefined" ? window.innerWidth / 2 : 400,
              y: typeof window !== "undefined" ? window.innerHeight / 2 : 300,
            })
          : { x: 400, y: 300 };

        const res = await fetch(`/api/ontologies/${activeOntologyId}/instances`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            label,
            classId,
            positionX: position.x,
            positionY: position.y,
          }),
        });

        if (res.ok) {
          const newInstance = await res.json();
          setInstances((prev) => [...prev, newInstance]);

          const cls = classes.find((c) => c.id === classId);
          const newNode: AppNode = {
            id: newInstance.id,
            type: "ontology",
            position: { x: position.x, y: position.y },
            data: {
              label: newInstance.label,
              instanceId: newInstance.id,
              classId: newInstance.classId,
              classColor: cls?.color || "#666",
              classIcon: cls?.icon,
              classLabel: cls?.label || "Unknown",
              description: newInstance.description,
            },
          };

          setNodes((nds) => [...nds, newNode]);

          setTimeout(() => {
            reactFlowInstance?.fitView({
              nodes: [{ id: newInstance.id }],
              duration: 400,
              padding: 0.3,
            });
          }, 50);
        }
      } catch (err) {
        console.error("Failed to create instance:", err);
      }
    },
    [activeOntologyId, classes, reactFlowInstance, setNodes]
  );

  const handleLinkInstances = useCallback(
    async (sourceId: string, targetId: string, propertyId: string) => {
      try {
        const res = await fetch(`/api/ontologies/${activeOntologyId}/statements`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            subjectId: sourceId,
            propertyId: propertyId || undefined,
            objectId: targetId,
          }),
        });

        if (res.ok) {
          const newStatement = await res.json();
          setStatements((prev) => [...prev, newStatement]);

          const prop = properties.find((p) => p.id === (propertyId || newStatement.propertyId));
          const newEdge: AppEdge = {
            id: `edge-${sourceId}-${targetId}-${Date.now()}`,
            source: sourceId,
            target: targetId,
            label: prop?.label || "relates to",
            type: "ontology",
            animated: false,
            style: { stroke: "#555", strokeWidth: 2 },
            labelStyle: { fill: "#888", fontSize: 11 },
            labelBgStyle: { fill: "#0f0f13" },
            labelBgPadding: [4, 4] as [number, number],
            labelBgBorderRadius: 4,
            data: {
              propertyId: propertyId || newStatement.propertyId,
              statementId: newStatement.id,
              onDelete: handleDeleteEdge,
            },
          };
          setEdges((eds) => [...eds, newEdge]);
          setLinkError(null);
        }
      } catch (err) {
        setLinkError("Failed to create link");
        console.error("Failed to link instances:", err);
      }
    },
    [activeOntologyId, properties, setEdges, handleDeleteEdge]
  );

  const handleCreateClass = useCallback(
    async (label: string) => {
      try {
        const res = await fetch(`/api/ontologies/${activeOntologyId}/classes`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            label,
            iri: `http://example.org/${label.toLowerCase().replace(/\s+/g, "-")}`,
          }),
        });
        if (res.ok) {
          const newClass = await res.json();
          setClasses((prev) => [...prev, newClass]);
        }
      } catch (err) {
        console.error("Failed to create class:", err);
      }
    },
    [activeOntologyId]
  );

  // ---- Class selection filter ----
  const filteredNodes = useMemo(() => {
    if (!selectedClassId) return visibleNodes;
    return visibleNodes.map((node) => ({
      ...node,
      data: {
        ...node.data,
        isDimmed: node.data.classId !== selectedClassId,
      },
    }));
  }, [visibleNodes, selectedClassId]);

  // ---- Detail instance ----
  const detailInstance = useMemo(
    () => instances.find((i) => i.id === detailInstanceId) || null,
    [instances, detailInstanceId]
  );

  // ---- Statement creator subject ----
  const openStatementCreator = useCallback((instance: Instance) => {
    setStatementCreatorSubject(instance);
    setStatementCreatorOpen(true);
  }, []);

  const handleStatementCreatorCreate = useCallback(
    (subjectId: string, propertyId: string, objectId?: string, valueLiteral?: string) => {
      handleCreateStatement({
        subjectId,
        propertyId,
        objectId,
        valueLiteral,
      });
      setStatementCreatorOpen(false);
      setStatementCreatorSubject(null);
    },
    [handleCreateStatement]
  );

  return (
    <div className="relative w-full h-full flex">
      {/* Sidebar */}
      <OntologySidebar
        ontologies={ontologies}
        activeOntologyId={activeOntologyId}
        onSelect={handleSelectOntology}
        onCreate={handleCreateOntology}
        onRename={handleRenameOntology}
        onDelete={handleDeleteOntology}
        isOpen={sidebarOpen}
        onToggle={() => setSidebarOpen((prev) => !prev)}
      />

      {/* Main canvas area */}
      <div className="flex-1 relative">
        <ReactFlow
          nodes={filteredNodes}
          edges={visibleEdges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeClick={onNodeClick}
          onPaneClick={onPaneClick}
          onNodeDragStop={onNodeDragStop}
          onInit={setReactFlowInstance}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          fitView
          fitViewOptions={{ padding: 0.3, duration: 500 }}
          minZoom={0.2}
          maxZoom={2}
          defaultEdgeOptions={{
            type: "ontology",
            style: { stroke: "#555", strokeWidth: 2 },
            labelStyle: { fill: "#888", fontSize: 11 },
            labelBgStyle: { fill: "#0f0f13" },
            labelBgPadding: [4, 4] as [number, number],
            labelBgBorderRadius: 4,
          }}
          proOptions={{ hideAttribution: true }}
          className="bg-[#0f0f13]"
        >
          <Background variant={BackgroundVariant.Dots} gap={24} size={1.5} color="#2a2a3a" />
          <Controls className="!bottom-24" />
          <MiniMap
            nodeStrokeWidth={3}
            nodeColor={(node) => {
              return (node.data?.classColor as string) || "#666";
            }}
            maskColor="rgba(15, 15, 19, 0.7)"
            className="!bg-[#1a1a24]/90 !border-[#2a2a3a] !rounded-lg !w-[180px] !h-[120px]"
          />
        </ReactFlow>

        {/* Loading indicator */}
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#0f0f13]/80 z-10">
            <div className="text-white/20 text-sm animate-pulse">Loading...</div>
          </div>
        )}

        {/* Focus Mode Indicator */}
        {focusNodeId && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10">
            <div className="flex items-center gap-3 bg-[#1a1a24]/90 backdrop-blur-md border border-[#2a2a3a] rounded-full px-5 py-2.5">
              <span className="text-xs text-white/50 uppercase tracking-wider font-medium">
                Focus Mode
              </span>
              <div className="w-px h-4 bg-white/10" />
              <span className="text-xs text-white/70 truncate max-w-[200px]">
                {nodes.find((n) => n.id === focusNodeId)?.data.label}
              </span>
              <button
                onClick={handleResetView}
                className="text-xs bg-white/10 hover:bg-white/20 text-white/80 hover:text-white rounded-full px-3 py-1 transition-colors cursor-pointer"
              >
                Reset View
              </button>
            </div>
          </div>
        )}

        {/* Title overlay */}
        {!focusNodeId && (
          <div className="absolute top-4 left-14 z-10 pointer-events-none">
            <h1 className="text-xl font-bold text-white/80 tracking-tight">Link-X</h1>
            <p className="text-xs text-white/30 mt-0.5">Ontology knowledge system</p>
          </div>
        )}

        {/* Instructions */}
        {!focusNodeId && (
          <div className="absolute top-14 right-4 z-10 pointer-events-none text-right">
            <p className="text-[11px] text-white/20">
              Click to focus · Drag handles to connect · Select + Delete to remove
            </p>
          </div>
        )}

        {/* Quick Capture */}
        <QuickCaptureOntology
          onCreateInstance={handleCreateInstance}
          onLinkInstances={handleLinkInstances}
          onCreateClass={handleCreateClass}
          classes={classes}
          instances={instances}
          properties={properties}
        />

        {/* Link error */}
        {linkError && (
          <div className="absolute bottom-20 left-1/2 -translate-x-1/2 z-10">
            <div className="flex items-center gap-2 bg-red-500/10 backdrop-blur-md border border-red-500/20 rounded-full px-4 py-2">
              <span className="text-xs text-red-300">{linkError}</span>
              <button
                onClick={() => setLinkError(null)}
                className="text-xs text-red-400 hover:text-red-200 ml-1 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Class Hierarchy Panel */}
      <div className="w-[220px] h-full shrink-0">
        <ClassHierarchyPanel
          classes={classes}
          onSelectClass={(id) =>
            setSelectedClassId((prev) => (prev === id ? undefined : id))
          }
          selectedClassId={selectedClassId}
        />
      </div>

      {/* Instance Detail Panel */}
      <InstanceDetailPanel
        instance={detailInstance}
        isOpen={!!detailInstanceId}
        onClose={handleCloseDetail}
        onUpdate={handleUpdateInstance}
        classes={classes}
        properties={properties}
        statements={statements}
        instances={instances}
        onCreateStatement={(stmt) => {
          if (detailInstance) {
            openStatementCreator(detailInstance);
          } else {
            handleCreateStatement(stmt);
          }
        }}
        onDeleteStatement={handleDeleteStatement}
      />

      {/* Statement Creator Modal */}
      {statementCreatorSubject && (
        <StatementCreator
          isOpen={statementCreatorOpen}
          onClose={() => {
            setStatementCreatorOpen(false);
            setStatementCreatorSubject(null);
          }}
          subject={statementCreatorSubject}
          properties={properties}
          instances={instances}
          onCreate={handleStatementCreatorCreate}
        />
      )}
    </div>
  );
}
