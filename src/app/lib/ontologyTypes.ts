// Core entity types for the ontology knowledge system

export interface Ontology {
  id: string;
  iri: string;
  label: string;
  description?: string;
  baseUri: string;
  createdAt: string;
  updatedAt: string;
}

export interface OntologyClass {
  id: string;
  ontologyId: string;
  iri: string;
  label: string;
  description?: string;
  superclassId?: string;
  color?: string;
  icon?: string;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  // Computed fields
  ancestors?: OntologyClass[];
  subclasses?: OntologyClass[];
  properties?: OntologyProperty[];
}

export type PropertyType = "object" | "datatype";

export interface OntologyProperty {
  id: string;
  ontologyId: string;
  iri: string;
  label: string;
  description?: string;
  propertyType: PropertyType;
  domainClassId?: string;
  rangeClassId?: string;
  rangeDatatype?: string;
  inversePropertyId?: string;
  isFunctional: boolean;
  isSymmetric: boolean;
  isTransitive: boolean;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  // Computed fields
  domainClass?: OntologyClass;
  rangeClass?: OntologyClass;
  inverseProperty?: OntologyProperty;
}

export interface Instance {
  id: string;
  ontologyId: string;
  iri?: string;
  label: string;
  description?: string;
  classId: string;
  positionX?: number;
  positionY?: number;
  width?: number;
  height?: number;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  // Computed fields
  class?: OntologyClass;
  types?: OntologyClass[];
  outgoingStatements?: Statement[];
  incomingStatements?: Statement[];
}

export interface Statement {
  id: string;
  ontologyId: string;
  subjectId: string;
  propertyId: string;
  objectId?: string;
  valueLiteral?: string;
  valueLang?: string;
  valueDatatype?: string;
  createdAt: string;
  updatedAt: string;
  // Computed fields
  subject?: Instance;
  property?: OntologyProperty;
  object?: Instance;
}

// React Flow bridge types
export interface GraphNode {
  id: string;
  type: "ontology";
  position: { x: number; y: number };
  data: {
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
  };
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  label: string;
  type: "ontology";
  animated?: boolean;
  style?: Record<string, unknown>;
  labelStyle?: Record<string, unknown>;
  labelBgStyle?: Record<string, unknown>;
  labelBgPadding?: [number, number];
  labelBgBorderRadius?: number;
  data: {
    propertyId: string;
    statementId: string;
    onDelete?: (id: string) => void;
  };
}

// Registry
export interface OntologyRegistry {
  activeOntologyId: string;
  ontologies: Record<string, Ontology>;
}

// Graph data for visualization
export interface OntologyGraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
}
