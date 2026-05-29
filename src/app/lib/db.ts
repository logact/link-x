import Database from "better-sqlite3";

const dbPath = process.env.DATABASE_PATH || "./lifeos.db";

let db: Database.Database | null = null;

// Legacy graph types (for migration only)
export interface Subgraph {
  nodes: Array<Record<string, unknown>>;
  edges: Array<Record<string, unknown>>;
}

export interface Graph {
  id: string;
  name: string;
  nodes: Array<Record<string, unknown>>;
  edges: Array<Record<string, unknown>>;
  subgraphs: Record<string, Subgraph>;
  createdAt: string;
  updatedAt: string;
}

export interface GraphRegistry {
  activeGraphId: string;
  graphs: Record<string, Graph>;
}

export function getDb(): Database.Database {
  if (!db) {
    db = new Database(dbPath);
    db.pragma("journal_mode = WAL");
    initSchema();
  }
  return db;
}

function initSchema() {
  const database = getDb();
  database.exec(`
    CREATE TABLE IF NOT EXISTS graphs (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      nodes_json TEXT NOT NULL DEFAULT '[]',
      edges_json TEXT NOT NULL DEFAULT '[]',
      subgraphs_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS registry (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      active_graph_id TEXT,
      FOREIGN KEY (active_graph_id) REFERENCES graphs(id)
    );
  `);
  initOntologySchema();
}

function initOntologySchema() {
  const database = getDb();
  database.exec(`
    CREATE TABLE IF NOT EXISTS ontologies (
      id TEXT PRIMARY KEY,
      iri TEXT NOT NULL UNIQUE,
      label TEXT NOT NULL,
      description TEXT,
      base_uri TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS classes (
      id TEXT PRIMARY KEY,
      ontology_id TEXT NOT NULL,
      iri TEXT NOT NULL,
      label TEXT NOT NULL,
      description TEXT,
      superclass_id TEXT,
      color TEXT,
      icon TEXT,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (ontology_id) REFERENCES ontologies(id) ON DELETE CASCADE,
      FOREIGN KEY (superclass_id) REFERENCES classes(id) ON DELETE SET NULL,
      UNIQUE(ontology_id, iri)
    );

    CREATE TABLE IF NOT EXISTS class_ancestors (
      class_id TEXT NOT NULL,
      ancestor_id TEXT NOT NULL,
      distance INTEGER NOT NULL DEFAULT 1,
      PRIMARY KEY (class_id, ancestor_id),
      FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
      FOREIGN KEY (ancestor_id) REFERENCES classes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS properties (
      id TEXT PRIMARY KEY,
      ontology_id TEXT NOT NULL,
      iri TEXT NOT NULL,
      label TEXT NOT NULL,
      description TEXT,
      property_type TEXT NOT NULL CHECK (property_type IN ('object', 'datatype')),
      domain_class_id TEXT,
      range_class_id TEXT,
      range_datatype TEXT,
      inverse_property_id TEXT,
      is_functional INTEGER NOT NULL DEFAULT 0,
      is_symmetric INTEGER NOT NULL DEFAULT 0,
      is_transitive INTEGER NOT NULL DEFAULT 0,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (ontology_id) REFERENCES ontologies(id) ON DELETE CASCADE,
      FOREIGN KEY (domain_class_id) REFERENCES classes(id) ON DELETE SET NULL,
      FOREIGN KEY (range_class_id) REFERENCES classes(id) ON DELETE SET NULL,
      FOREIGN KEY (inverse_property_id) REFERENCES properties(id) ON DELETE SET NULL,
      UNIQUE(ontology_id, iri)
    );

    CREATE TABLE IF NOT EXISTS instances (
      id TEXT PRIMARY KEY,
      ontology_id TEXT NOT NULL,
      iri TEXT,
      label TEXT NOT NULL,
      description TEXT,
      class_id TEXT NOT NULL,
      position_x REAL,
      position_y REAL,
      width REAL,
      height REAL,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (ontology_id) REFERENCES ontologies(id) ON DELETE CASCADE,
      FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE RESTRICT,
      UNIQUE(ontology_id, iri)
    );

    CREATE TABLE IF NOT EXISTS instance_types (
      instance_id TEXT NOT NULL,
      class_id TEXT NOT NULL,
      PRIMARY KEY (instance_id, class_id),
      FOREIGN KEY (instance_id) REFERENCES instances(id) ON DELETE CASCADE,
      FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS statements (
      id TEXT PRIMARY KEY,
      ontology_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      property_id TEXT NOT NULL,
      object_id TEXT,
      value_literal TEXT,
      value_lang TEXT,
      value_datatype TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (ontology_id) REFERENCES ontologies(id) ON DELETE CASCADE,
      FOREIGN KEY (subject_id) REFERENCES instances(id) ON DELETE CASCADE,
      FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE RESTRICT,
      FOREIGN KEY (object_id) REFERENCES instances(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_statements_subject ON statements(subject_id);
    CREATE INDEX IF NOT EXISTS idx_statements_object ON statements(object_id);
    CREATE INDEX IF NOT EXISTS idx_statements_property ON statements(property_id);
    CREATE INDEX IF NOT EXISTS idx_statements_ontology ON statements(ontology_id);
    CREATE INDEX IF NOT EXISTS idx_instances_class ON instances(class_id);
    CREATE INDEX IF NOT EXISTS idx_instances_ontology ON instances(ontology_id);
    CREATE INDEX IF NOT EXISTS idx_classes_ontology ON classes(ontology_id);
    CREATE INDEX IF NOT EXISTS idx_classes_superclass ON classes(superclass_id);
    CREATE INDEX IF NOT EXISTS idx_properties_ontology ON properties(ontology_id);

    CREATE TABLE IF NOT EXISTS ontology_registry (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      active_ontology_id TEXT
    );
  `);
}

export function getAllGraphs(): Graph[] {
  const database = getDb();
  const rows = database.prepare("SELECT * FROM graphs ORDER BY updated_at DESC").all() as Array<{
    id: string;
    name: string;
    nodes_json: string;
    edges_json: string;
    subgraphs_json: string;
    created_at: string;
    updated_at: string;
  }>;

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    nodes: JSON.parse(row.nodes_json),
    edges: JSON.parse(row.edges_json),
    subgraphs: JSON.parse(row.subgraphs_json),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export function getGraphById(id: string): Graph | null {
  const database = getDb();
  const row = database.prepare("SELECT * FROM graphs WHERE id = ?").get(id) as {
    id: string;
    name: string;
    nodes_json: string;
    edges_json: string;
    subgraphs_json: string;
    created_at: string;
    updated_at: string;
  } | undefined;

  if (!row) return null;

  return {
    id: row.id,
    name: row.name,
    nodes: JSON.parse(row.nodes_json),
    edges: JSON.parse(row.edges_json),
    subgraphs: JSON.parse(row.subgraphs_json),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function createGraph(graph: Graph): void {
  const database = getDb();
  database.prepare(
    `INSERT INTO graphs (id, name, nodes_json, edges_json, subgraphs_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    graph.id,
    graph.name,
    JSON.stringify(graph.nodes),
    JSON.stringify(graph.edges),
    JSON.stringify(graph.subgraphs),
    graph.createdAt,
    graph.updatedAt
  );
}

export function updateGraph(graph: Graph): void {
  const database = getDb();
  database.prepare(
    `UPDATE graphs
     SET name = ?, nodes_json = ?, edges_json = ?, subgraphs_json = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    graph.name,
    JSON.stringify(graph.nodes),
    JSON.stringify(graph.edges),
    JSON.stringify(graph.subgraphs),
    graph.updatedAt,
    graph.id
  );
}

export function deleteGraph(id: string): void {
  const database = getDb();
  database.prepare("DELETE FROM graphs WHERE id = ?").run(id);
}

export function getRegistry(): GraphRegistry | null {
  const database = getDb();
  const row = database.prepare(
    "SELECT active_graph_id FROM registry WHERE id = 1"
  ).get() as { active_graph_id: string | null } | undefined;

  if (!row) return null;

  const graphs = getAllGraphs();
  if (graphs.length === 0) return null;

  const activeGraphId = row.active_graph_id ?? graphs[0].id;

  return {
    activeGraphId,
    graphs: Object.fromEntries(graphs.map((g) => [g.id, g])),
  };
}

export function saveRegistry(registry: GraphRegistry): void {
  const database = getDb();

  for (const graph of Object.values(registry.graphs)) {
    const existing = getGraphById(graph.id);
    if (existing) {
      updateGraph(graph);
    } else {
      createGraph(graph);
    }
  }

  const current = database.prepare("SELECT id FROM registry WHERE id = 1").get();
  if (current) {
    database.prepare("UPDATE registry SET active_graph_id = ? WHERE id = 1").run(registry.activeGraphId);
  } else {
    database.prepare("INSERT INTO registry (id, active_graph_id) VALUES (1, ?)").run(registry.activeGraphId);
  }
}

export function getLegacyGraphs(): Graph[] {
  return getAllGraphs();
}
