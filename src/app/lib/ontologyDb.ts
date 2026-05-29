import { getDb } from "./db";
import type {
  Ontology,
  OntologyClass,
  OntologyProperty,
  Instance,
  Statement,
  OntologyGraphData,
  OntologyRegistry,
  PropertyType,
} from "./ontologyTypes";

// ---------- Helpers ----------

function now(): string {
  return new Date().toISOString();
}

function genId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function toBool(v: number | null | undefined): boolean {
  return v === 1;
}

function fromBool(v: boolean): number {
  return v ? 1 : 0;
}

function parseMeta(json: string | null): Record<string, unknown> {
  try {
    return json ? (JSON.parse(json) as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function toIri(baseUri: string, label: string): string {
  const slug = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${baseUri}${slug}`;
}

// ---------- Ontologies ----------

export function getAllOntologies(): Ontology[] {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT id, iri, label, description, base_uri, created_at, updated_at FROM ontologies ORDER BY updated_at DESC"
    )
    .all() as Array<{
    id: string;
    iri: string;
    label: string;
    description: string | null;
    base_uri: string;
    created_at: string;
    updated_at: string;
  }>;
  return rows.map((r) => ({
    id: r.id,
    iri: r.iri,
    label: r.label,
    description: r.description ?? undefined,
    baseUri: r.base_uri,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
}

export function getOntologyById(id: string): Ontology | null {
  const db = getDb();
  const r = db
    .prepare(
      "SELECT id, iri, label, description, base_uri, created_at, updated_at FROM ontologies WHERE id = ?"
    )
    .get(id) as {
    id: string;
    iri: string;
    label: string;
    description: string | null;
    base_uri: string;
    created_at: string;
    updated_at: string;
  } | undefined;
  if (!r) return null;
  return {
    id: r.id,
    iri: r.iri,
    label: r.label,
    description: r.description ?? undefined,
    baseUri: r.base_uri,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function createOntology(
  label: string,
  description?: string,
  baseUri?: string
): Ontology {
  const db = getDb();
  const id = genId();
  const bUri = baseUri || `http://onto.local/${id}#`;
  const iri = `${bUri}ontology`;
  const n = now();
  db.prepare(
    "INSERT INTO ontologies (id, iri, label, description, base_uri, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).run(id, iri, label, description ?? null, bUri, n, n);

  // Create a root Thing class automatically
  createClass(id, "Thing", "The root class of all things", undefined, "#64748b");

  return {
    id,
    iri,
    label,
    description,
    baseUri: bUri,
    createdAt: n,
    updatedAt: n,
  };
}

export function updateOntology(
  id: string,
  updates: Partial<Pick<Ontology, "label" | "description" | "baseUri">>
): void {
  const db = getDb();
  const sets: string[] = [];
  const vals: (string | null)[] = [];
  if (updates.label !== undefined) {
    sets.push("label = ?");
    vals.push(updates.label);
  }
  if (updates.description !== undefined) {
    sets.push("description = ?");
    vals.push(updates.description ?? null);
  }
  if (updates.baseUri !== undefined) {
    sets.push("base_uri = ?");
    vals.push(updates.baseUri);
  }
  if (sets.length === 0) return;
  sets.push("updated_at = ?");
  vals.push(now());
  vals.push(id);
  db.prepare(
    `UPDATE ontologies SET ${sets.join(", ")} WHERE id = ?`
  ).run(...vals);
}

export function deleteOntology(id: string): void {
  const db = getDb();
  db.prepare("DELETE FROM ontologies WHERE id = ?").run(id);
}

// ---------- Classes ----------

export function getClassesByOntology(ontologyId: string): OntologyClass[] {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT id, ontology_id, iri, label, description, superclass_id, color, icon, metadata_json, created_at, updated_at FROM classes WHERE ontology_id = ? ORDER BY label"
    )
    .all(ontologyId) as Array<{
    id: string;
    ontology_id: string;
    iri: string;
    label: string;
    description: string | null;
    superclass_id: string | null;
    color: string | null;
    icon: string | null;
    metadata_json: string;
    created_at: string;
    updated_at: string;
  }>;
  return rows.map((r) => ({
    id: r.id,
    ontologyId: r.ontology_id,
    iri: r.iri,
    label: r.label,
    description: r.description ?? undefined,
    superclassId: r.superclass_id ?? undefined,
    color: r.color ?? undefined,
    icon: r.icon ?? undefined,
    metadata: parseMeta(r.metadata_json),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
}

export function getClassById(id: string): OntologyClass | null {
  const db = getDb();
  const r = db
    .prepare(
      "SELECT id, ontology_id, iri, label, description, superclass_id, color, icon, metadata_json, created_at, updated_at FROM classes WHERE id = ?"
    )
    .get(id) as {
    id: string;
    ontology_id: string;
    iri: string;
    label: string;
    description: string | null;
    superclass_id: string | null;
    color: string | null;
    icon: string | null;
    metadata_json: string;
    created_at: string;
    updated_at: string;
  } | undefined;
  if (!r) return null;
  return {
    id: r.id,
    ontologyId: r.ontology_id,
    iri: r.iri,
    label: r.label,
    description: r.description ?? undefined,
    superclassId: r.superclass_id ?? undefined,
    color: r.color ?? undefined,
    icon: r.icon ?? undefined,
    metadata: parseMeta(r.metadata_json),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function createClass(
  ontologyId: string,
  label: string,
  description?: string,
  superclassId?: string,
  color?: string,
  icon?: string,
  metadata?: Record<string, unknown>
): OntologyClass {
  const db = getDb();
  const id = genId();
  const ontology = getOntologyById(ontologyId);
  const iri = toIri(ontology?.baseUri || "http://onto.local/", label);
  const n = now();
  db.prepare(
    "INSERT INTO classes (id, ontology_id, iri, label, description, superclass_id, color, icon, metadata_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  ).run(
    id,
    ontologyId,
    iri,
    label,
    description ?? null,
    superclassId ?? null,
    color ?? null,
    icon ?? null,
    JSON.stringify(metadata ?? {}),
    n,
    n
  );

  // Update closure table
  rebuildClassAncestors(id);
  // Update descendants if any
  if (superclassId) {
    updateDescendantAncestors(ontologyId);
  }

  return {
    id,
    ontologyId,
    iri,
    label,
    description,
    superclassId,
    color,
    icon,
    metadata: metadata ?? {},
    createdAt: n,
    updatedAt: n,
  };
}

export function updateClass(
  id: string,
  updates: Partial<
    Pick<
      OntologyClass,
      "label" | "description" | "superclassId" | "color" | "icon" | "metadata"
    >
  >
): void {
  const db = getDb();
  const sets: string[] = [];
  const vals: (string | null | number)[] = [];
  if (updates.label !== undefined) {
    sets.push("label = ?");
    vals.push(updates.label);
  }
  if (updates.description !== undefined) {
    sets.push("description = ?");
    vals.push(updates.description ?? null);
  }
  if (updates.superclassId !== undefined) {
    sets.push("superclass_id = ?");
    vals.push(updates.superclassId ?? null);
  }
  if (updates.color !== undefined) {
    sets.push("color = ?");
    vals.push(updates.color ?? null);
  }
  if (updates.icon !== undefined) {
    sets.push("icon = ?");
    vals.push(updates.icon ?? null);
  }
  if (updates.metadata !== undefined) {
    sets.push("metadata_json = ?");
    vals.push(JSON.stringify(updates.metadata));
  }
  if (sets.length === 0) return;
  sets.push("updated_at = ?");
  vals.push(now());
  vals.push(id);
  db.prepare(`UPDATE classes SET ${sets.join(", ")} WHERE id = ?`).run(
    ...vals
  );

  // Rebuild closure if hierarchy changed
  if (updates.superclassId !== undefined) {
    rebuildClassAncestors(id);
    const cls = getClassById(id);
    if (cls) {
      updateDescendantAncestors(cls.ontologyId);
    }
  }
}

export function deleteClass(id: string): void {
  const db = getDb();
  db.prepare("DELETE FROM classes WHERE id = ?").run(id);
}

// Closure table maintenance
function rebuildClassAncestors(classId: string): void {
  const db = getDb();
  // Remove existing entries for this class
  db.prepare("DELETE FROM class_ancestors WHERE class_id = ?").run(classId);

  // Build ancestor chain
  let currentId: string | null = classId;
  const visited = new Set<string>();
  let distance = 1;
  while (currentId && !visited.has(currentId)) {
    visited.add(currentId);
    const row = db
      .prepare("SELECT superclass_id FROM classes WHERE id = ?")
      .get(currentId) as { superclass_id: string | null } | undefined;
    if (row?.superclass_id) {
      db.prepare(
        "INSERT OR IGNORE INTO class_ancestors (class_id, ancestor_id, distance) VALUES (?, ?, ?)"
      ).run(classId, row.superclass_id, distance);
      currentId = row.superclass_id;
      distance++;
    } else {
      break;
    }
  }
}

function updateDescendantAncestors(ontologyId: string): void {
  const db = getDb();
  const classes = getClassesByOntology(ontologyId);
  for (const cls of classes) {
    rebuildClassAncestors(cls.id);
  }
}

export function getClassHierarchy(
  ontologyId: string
): Array<OntologyClass & { childIds: string[] }> {
  const classes = getClassesByOntology(ontologyId);
  const children = new Map<string, string[]>();
  for (const c of classes) {
    if (c.superclassId) {
      const arr = children.get(c.superclassId) || [];
      arr.push(c.id);
      children.set(c.superclassId, arr);
    }
  }
  return classes.map((c) => ({
    ...c,
    childIds: children.get(c.id) || [],
  }));
}

export function getClassAncestors(classId: string): OntologyClass[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT c.id, c.ontology_id, c.iri, c.label, c.description, c.superclass_id, c.color, c.icon, c.metadata_json, c.created_at, c.updated_at
       FROM class_ancestors ca
       JOIN classes c ON ca.ancestor_id = c.id
       WHERE ca.class_id = ?
       ORDER BY ca.distance`
    )
    .all(classId) as Array<{
    id: string;
    ontology_id: string;
    iri: string;
    label: string;
    description: string | null;
    superclass_id: string | null;
    color: string | null;
    icon: string | null;
    metadata_json: string;
    created_at: string;
    updated_at: string;
  }>;
  return rows.map((r) => ({
    id: r.id,
    ontologyId: r.ontology_id,
    iri: r.iri,
    label: r.label,
    description: r.description ?? undefined,
    superclassId: r.superclass_id ?? undefined,
    color: r.color ?? undefined,
    icon: r.icon ?? undefined,
    metadata: parseMeta(r.metadata_json),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
}

// ---------- Properties ----------

export function getPropertiesByOntology(
  ontologyId: string
): OntologyProperty[] {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT id, ontology_id, iri, label, description, property_type, domain_class_id, range_class_id, range_datatype, inverse_property_id, is_functional, is_symmetric, is_transitive, metadata_json, created_at, updated_at FROM properties WHERE ontology_id = ? ORDER BY label"
    )
    .all(ontologyId) as Array<{
    id: string;
    ontology_id: string;
    iri: string;
    label: string;
    description: string | null;
    property_type: string;
    domain_class_id: string | null;
    range_class_id: string | null;
    range_datatype: string | null;
    inverse_property_id: string | null;
    is_functional: number;
    is_symmetric: number;
    is_transitive: number;
    metadata_json: string;
    created_at: string;
    updated_at: string;
  }>;
  return rows.map((r) => ({
    id: r.id,
    ontologyId: r.ontology_id,
    iri: r.iri,
    label: r.label,
    description: r.description ?? undefined,
    propertyType: r.property_type as PropertyType,
    domainClassId: r.domain_class_id ?? undefined,
    rangeClassId: r.range_class_id ?? undefined,
    rangeDatatype: r.range_datatype ?? undefined,
    inversePropertyId: r.inverse_property_id ?? undefined,
    isFunctional: toBool(r.is_functional),
    isSymmetric: toBool(r.is_symmetric),
    isTransitive: toBool(r.is_transitive),
    metadata: parseMeta(r.metadata_json),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
}

export function getPropertyById(id: string): OntologyProperty | null {
  const db = getDb();
  const r = db
    .prepare(
      "SELECT id, ontology_id, iri, label, description, property_type, domain_class_id, range_class_id, range_datatype, inverse_property_id, is_functional, is_symmetric, is_transitive, metadata_json, created_at, updated_at FROM properties WHERE id = ?"
    )
    .get(id) as {
    id: string;
    ontology_id: string;
    iri: string;
    label: string;
    description: string | null;
    property_type: string;
    domain_class_id: string | null;
    range_class_id: string | null;
    range_datatype: string | null;
    inverse_property_id: string | null;
    is_functional: number;
    is_symmetric: number;
    is_transitive: number;
    metadata_json: string;
    created_at: string;
    updated_at: string;
  } | undefined;
  if (!r) return null;
  return {
    id: r.id,
    ontologyId: r.ontology_id,
    iri: r.iri,
    label: r.label,
    description: r.description ?? undefined,
    propertyType: r.property_type as PropertyType,
    domainClassId: r.domain_class_id ?? undefined,
    rangeClassId: r.range_class_id ?? undefined,
    rangeDatatype: r.range_datatype ?? undefined,
    inversePropertyId: r.inverse_property_id ?? undefined,
    isFunctional: toBool(r.is_functional),
    isSymmetric: toBool(r.is_symmetric),
    isTransitive: toBool(r.is_transitive),
    metadata: parseMeta(r.metadata_json),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function createProperty(
  ontologyId: string,
  label: string,
  propertyType: PropertyType,
  description?: string,
  domainClassId?: string,
  rangeClassId?: string,
  rangeDatatype?: string
): OntologyProperty {
  const db = getDb();
  const id = genId();
  const ontology = getOntologyById(ontologyId);
  const iri = toIri(ontology?.baseUri || "http://onto.local/", label);
  const n = now();
  db.prepare(
    "INSERT INTO properties (id, ontology_id, iri, label, description, property_type, domain_class_id, range_class_id, range_datatype, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  ).run(
    id,
    ontologyId,
    iri,
    label,
    description ?? null,
    propertyType,
    domainClassId ?? null,
    rangeClassId ?? null,
    rangeDatatype ?? null,
    n,
    n
  );
  return {
    id,
    ontologyId,
    iri,
    label,
    description,
    propertyType,
    domainClassId,
    rangeClassId,
    rangeDatatype,
    isFunctional: false,
    isSymmetric: false,
    isTransitive: false,
    metadata: {},
    createdAt: n,
    updatedAt: n,
  };
}

export function updateProperty(
  id: string,
  updates: Partial<
    Pick<
      OntologyProperty,
      | "label"
      | "description"
      | "domainClassId"
      | "rangeClassId"
      | "rangeDatatype"
      | "isFunctional"
      | "isSymmetric"
      | "isTransitive"
      | "metadata"
    >
  >
): void {
  const db = getDb();
  const sets: string[] = [];
  const vals: (string | null | number)[] = [];
  if (updates.label !== undefined) {
    sets.push("label = ?");
    vals.push(updates.label);
  }
  if (updates.description !== undefined) {
    sets.push("description = ?");
    vals.push(updates.description ?? null);
  }
  if (updates.domainClassId !== undefined) {
    sets.push("domain_class_id = ?");
    vals.push(updates.domainClassId ?? null);
  }
  if (updates.rangeClassId !== undefined) {
    sets.push("range_class_id = ?");
    vals.push(updates.rangeClassId ?? null);
  }
  if (updates.rangeDatatype !== undefined) {
    sets.push("range_datatype = ?");
    vals.push(updates.rangeDatatype ?? null);
  }
  if (updates.isFunctional !== undefined) {
    sets.push("is_functional = ?");
    vals.push(fromBool(updates.isFunctional));
  }
  if (updates.isSymmetric !== undefined) {
    sets.push("is_symmetric = ?");
    vals.push(fromBool(updates.isSymmetric));
  }
  if (updates.isTransitive !== undefined) {
    sets.push("is_transitive = ?");
    vals.push(fromBool(updates.isTransitive));
  }
  if (updates.metadata !== undefined) {
    sets.push("metadata_json = ?");
    vals.push(JSON.stringify(updates.metadata));
  }
  if (sets.length === 0) return;
  sets.push("updated_at = ?");
  vals.push(now());
  vals.push(id);
  db.prepare(`UPDATE properties SET ${sets.join(", ")} WHERE id = ?`).run(
    ...vals
  );
}

export function deleteProperty(id: string): void {
  const db = getDb();
  db.prepare("DELETE FROM properties WHERE id = ?").run(id);
}

// ---------- Instances ----------

export function getInstancesByOntology(
  ontologyId: string,
  classId?: string
): Instance[] {
  const db = getDb();
  let query =
    "SELECT id, ontology_id, iri, label, description, class_id, position_x, position_y, width, height, metadata_json, created_at, updated_at FROM instances WHERE ontology_id = ?";
  const params: (string | number)[] = [ontologyId];
  if (classId) {
    query += " AND class_id = ?";
    params.push(classId);
  }
  query += " ORDER BY label";
  const rows = db.prepare(query).all(...params) as Array<{
    id: string;
    ontology_id: string;
    iri: string | null;
    label: string;
    description: string | null;
    class_id: string;
    position_x: number | null;
    position_y: number | null;
    width: number | null;
    height: number | null;
    metadata_json: string;
    created_at: string;
    updated_at: string;
  }>;
  return rows.map((r) => ({
    id: r.id,
    ontologyId: r.ontology_id,
    iri: r.iri ?? undefined,
    label: r.label,
    description: r.description ?? undefined,
    classId: r.class_id,
    positionX: r.position_x ?? undefined,
    positionY: r.position_y ?? undefined,
    width: r.width ?? undefined,
    height: r.height ?? undefined,
    metadata: parseMeta(r.metadata_json),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
}

export function getInstanceById(id: string): Instance | null {
  const db = getDb();
  const r = db
    .prepare(
      "SELECT id, ontology_id, iri, label, description, class_id, position_x, position_y, width, height, metadata_json, created_at, updated_at FROM instances WHERE id = ?"
    )
    .get(id) as {
    id: string;
    ontology_id: string;
    iri: string | null;
    label: string;
    description: string | null;
    class_id: string;
    position_x: number | null;
    position_y: number | null;
    width: number | null;
    height: number | null;
    metadata_json: string;
    created_at: string;
    updated_at: string;
  } | undefined;
  if (!r) return null;
  return {
    id: r.id,
    ontologyId: r.ontology_id,
    iri: r.iri ?? undefined,
    label: r.label,
    description: r.description ?? undefined,
    classId: r.class_id,
    positionX: r.position_x ?? undefined,
    positionY: r.position_y ?? undefined,
    width: r.width ?? undefined,
    height: r.height ?? undefined,
    metadata: parseMeta(r.metadata_json),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function createInstance(
  ontologyId: string,
  label: string,
  classId: string,
  description?: string,
  position?: { x: number; y: number }
): Instance {
  const db = getDb();
  const id = genId();
  const ontology = getOntologyById(ontologyId);
  const iri = toIri(ontology?.baseUri || "http://onto.local/", label);
  const n = now();
  db.prepare(
    "INSERT INTO instances (id, ontology_id, iri, label, description, class_id, position_x, position_y, metadata_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  ).run(
    id,
    ontologyId,
    iri,
    label,
    description ?? null,
    classId,
    position?.x ?? null,
    position?.y ?? null,
    "{}",
    n,
    n
  );
  // Add to instance_types
  db.prepare(
    "INSERT INTO instance_types (instance_id, class_id) VALUES (?, ?)"
  ).run(id, classId);
  return {
    id,
    ontologyId,
    iri,
    label,
    description,
    classId,
    positionX: position?.x,
    positionY: position?.y,
    metadata: {},
    createdAt: n,
    updatedAt: n,
  };
}

export function updateInstance(
  id: string,
  updates: Partial<
    Pick<
      Instance,
      | "label"
      | "description"
      | "classId"
      | "positionX"
      | "positionY"
      | "width"
      | "height"
      | "metadata"
    >
  >
): void {
  const db = getDb();
  const sets: string[] = [];
  const vals: (string | null | number)[] = [];
  if (updates.label !== undefined) {
    sets.push("label = ?");
    vals.push(updates.label);
  }
  if (updates.description !== undefined) {
    sets.push("description = ?");
    vals.push(updates.description ?? null);
  }
  if (updates.classId !== undefined) {
    sets.push("class_id = ?");
    vals.push(updates.classId);
  }
  if (updates.positionX !== undefined) {
    sets.push("position_x = ?");
    vals.push(updates.positionX);
  }
  if (updates.positionY !== undefined) {
    sets.push("position_y = ?");
    vals.push(updates.positionY);
  }
  if (updates.width !== undefined) {
    sets.push("width = ?");
    vals.push(updates.width);
  }
  if (updates.height !== undefined) {
    sets.push("height = ?");
    vals.push(updates.height);
  }
  if (updates.metadata !== undefined) {
    sets.push("metadata_json = ?");
    vals.push(JSON.stringify(updates.metadata));
  }
  if (sets.length === 0) return;
  sets.push("updated_at = ?");
  vals.push(now());
  vals.push(id);
  db.prepare(`UPDATE instances SET ${sets.join(", ")} WHERE id = ?`).run(
    ...vals
  );

  if (updates.classId !== undefined) {
    db.prepare("DELETE FROM instance_types WHERE instance_id = ?").run(id);
    db.prepare(
      "INSERT INTO instance_types (instance_id, class_id) VALUES (?, ?)"
    ).run(id, updates.classId);
  }
}

export function deleteInstance(id: string): void {
  const db = getDb();
  db.prepare("DELETE FROM instances WHERE id = ?").run(id);
}

export function searchInstances(
  ontologyId: string,
  query: string
): Instance[] {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT id, ontology_id, iri, label, description, class_id, position_x, position_y, width, height, metadata_json, created_at, updated_at FROM instances WHERE ontology_id = ? AND label LIKE ? ORDER BY label LIMIT 50"
    )
    .all(ontologyId, `%${query}%`) as Array<{
    id: string;
    ontology_id: string;
    iri: string | null;
    label: string;
    description: string | null;
    class_id: string;
    position_x: number | null;
    position_y: number | null;
    width: number | null;
    height: number | null;
    metadata_json: string;
    created_at: string;
    updated_at: string;
  }>;
  return rows.map((r) => ({
    id: r.id,
    ontologyId: r.ontology_id,
    iri: r.iri ?? undefined,
    label: r.label,
    description: r.description ?? undefined,
    classId: r.class_id,
    positionX: r.position_x ?? undefined,
    positionY: r.position_y ?? undefined,
    width: r.width ?? undefined,
    height: r.height ?? undefined,
    metadata: parseMeta(r.metadata_json),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
}

// ---------- Statements ----------

export function getStatementsByOntology(
  ontologyId: string,
  filters?: { subjectId?: string; objectId?: string; propertyId?: string }
): Statement[] {
  const db = getDb();
  let query =
    "SELECT id, ontology_id, subject_id, property_id, object_id, value_literal, value_lang, value_datatype, created_at, updated_at FROM statements WHERE ontology_id = ?";
  const params: (string | number)[] = [ontologyId];
  if (filters?.subjectId) {
    query += " AND subject_id = ?";
    params.push(filters.subjectId);
  }
  if (filters?.objectId) {
    query += " AND object_id = ?";
    params.push(filters.objectId);
  }
  if (filters?.propertyId) {
    query += " AND property_id = ?";
    params.push(filters.propertyId);
  }
  query += " ORDER BY created_at DESC";
  const rows = db.prepare(query).all(...params) as Array<{
    id: string;
    ontology_id: string;
    subject_id: string;
    property_id: string;
    object_id: string | null;
    value_literal: string | null;
    value_lang: string | null;
    value_datatype: string | null;
    created_at: string;
    updated_at: string;
  }>;
  return rows.map((r) => ({
    id: r.id,
    ontologyId: r.ontology_id,
    subjectId: r.subject_id,
    propertyId: r.property_id,
    objectId: r.object_id ?? undefined,
    valueLiteral: r.value_literal ?? undefined,
    valueLang: r.value_lang ?? undefined,
    valueDatatype: r.value_datatype ?? undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
}

export function getStatementById(id: string): Statement | null {
  const db = getDb();
  const r = db
    .prepare(
      "SELECT id, ontology_id, subject_id, property_id, object_id, value_literal, value_lang, value_datatype, created_at, updated_at FROM statements WHERE id = ?"
    )
    .get(id) as {
    id: string;
    ontology_id: string;
    subject_id: string;
    property_id: string;
    object_id: string | null;
    value_literal: string | null;
    value_lang: string | null;
    value_datatype: string | null;
    created_at: string;
    updated_at: string;
  } | undefined;
  if (!r) return null;
  return {
    id: r.id,
    ontologyId: r.ontology_id,
    subjectId: r.subject_id,
    propertyId: r.property_id,
    objectId: r.object_id ?? undefined,
    valueLiteral: r.value_literal ?? undefined,
    valueLang: r.value_lang ?? undefined,
    valueDatatype: r.value_datatype ?? undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function createStatement(
  ontologyId: string,
  subjectId: string,
  propertyId: string,
  objectId?: string,
  valueLiteral?: string,
  valueLang?: string,
  valueDatatype?: string
): Statement {
  const db = getDb();
  const id = genId();
  const n = now();
  db.prepare(
    "INSERT INTO statements (id, ontology_id, subject_id, property_id, object_id, value_literal, value_lang, value_datatype, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  ).run(
    id,
    ontologyId,
    subjectId,
    propertyId,
    objectId ?? null,
    valueLiteral ?? null,
    valueLang ?? null,
    valueDatatype ?? null,
    n,
    n
  );
  return {
    id,
    ontologyId,
    subjectId,
    propertyId,
    objectId,
    valueLiteral,
    valueLang,
    valueDatatype,
    createdAt: n,
    updatedAt: n,
  };
}

export function updateStatement(
  id: string,
  updates: Partial<
    Pick<
      Statement,
      "objectId" | "valueLiteral" | "valueLang" | "valueDatatype"
    >
  >
): void {
  const db = getDb();
  const sets: string[] = [];
  const vals: (string | null)[] = [];
  if (updates.objectId !== undefined) {
    sets.push("object_id = ?");
    vals.push(updates.objectId ?? null);
  }
  if (updates.valueLiteral !== undefined) {
    sets.push("value_literal = ?");
    vals.push(updates.valueLiteral ?? null);
  }
  if (updates.valueLang !== undefined) {
    sets.push("value_lang = ?");
    vals.push(updates.valueLang ?? null);
  }
  if (updates.valueDatatype !== undefined) {
    sets.push("value_datatype = ?");
    vals.push(updates.valueDatatype ?? null);
  }
  if (sets.length === 0) return;
  sets.push("updated_at = ?");
  vals.push(now());
  vals.push(id);
  db.prepare(`UPDATE statements SET ${sets.join(", ")} WHERE id = ?`).run(
    ...vals
  );
}

export function deleteStatement(id: string): void {
  const db = getDb();
  db.prepare("DELETE FROM statements WHERE id = ?").run(id);
}

// ---------- Graph Data (React Flow bridge) ----------

export function getGraphData(ontologyId: string): OntologyGraphData {
  const db = getDb();
  const classMap = new Map<string, OntologyClass>();
  const classes = getClassesByOntology(ontologyId);
  for (const c of classes) classMap.set(c.id, c);

  const instanceRows = db
    .prepare(
      "SELECT id, label, class_id, position_x, position_y, description FROM instances WHERE ontology_id = ?"
    )
    .all(ontologyId) as Array<{
    id: string;
    label: string;
    class_id: string;
    position_x: number | null;
    position_y: number | null;
    description: string | null;
  }>;

  const nodes = instanceRows.map((r) => {
    const cls = classMap.get(r.class_id);
    return {
      id: r.id,
      type: "ontology" as const,
      position: {
        x: r.position_x ?? Math.random() * 600,
        y: r.position_y ?? Math.random() * 400,
      },
      data: {
        label: r.label,
        instanceId: r.id,
        classId: r.class_id,
        classColor: cls?.color || "#64748b",
        classIcon: cls?.icon,
        classLabel: cls?.label || "Thing",
        description: r.description ?? undefined,
      },
    };
  });

  const statementRows = db
    .prepare(
      `SELECT s.id, s.subject_id, s.object_id, s.property_id, p.label as property_label
       FROM statements s
       JOIN properties p ON s.property_id = p.id
       WHERE s.ontology_id = ? AND s.object_id IS NOT NULL`
    )
    .all(ontologyId) as Array<{
    id: string;
    subject_id: string;
    object_id: string;
    property_id: string;
    property_label: string;
  }>;

  const edges = statementRows.map((r) => ({
    id: r.id,
    source: r.subject_id,
    target: r.object_id,
    label: r.property_label,
    type: "ontology" as const,
    data: {
      propertyId: r.property_id,
      statementId: r.id,
    },
  }));

  return { nodes, edges };
}

// ---------- Registry ----------

export function getOntologyRegistry(): OntologyRegistry | null {
  const db = getDb();
  const row = db
    .prepare(
      "SELECT active_ontology_id FROM ontology_registry WHERE id = 1"
    )
    .get() as { active_ontology_id: string | null } | undefined;

  const ontologies = getAllOntologies();
  if (ontologies.length === 0) return null;

  const activeId =
    row?.active_ontology_id ??
    ontologies[0]?.id ??
    "";

  return {
    activeOntologyId: activeId,
    ontologies: Object.fromEntries(ontologies.map((o) => [o.id, o])),
  };
}

export function saveOntologyRegistry(registry: OntologyRegistry): void {
  const db = getDb();
  const current = db
    .prepare("SELECT id FROM ontology_registry WHERE id = 1")
    .get();
  if (current) {
    db.prepare(
      "UPDATE ontology_registry SET active_ontology_id = ? WHERE id = 1"
    ).run(registry.activeOntologyId);
  } else {
    db.prepare(
      "INSERT INTO ontology_registry (id, active_ontology_id) VALUES (1, ?)"
    ).run(registry.activeOntologyId);
  }
}

export function ensureOntologyRegistry(): OntologyRegistry {
  const db = getDb();
  const registry = getOntologyRegistry();
  if (registry) return registry;

  // Create default ontology
  const ontology = createOntology("Default Ontology", "Auto-created default ontology");

  // Create default classes
  createClass(ontology.id, "Ambiguous Thought", "An unclear or fuzzy thought", undefined, "#7c3aed");
  createClass(ontology.id, "Idea", "A clarified idea or concept", undefined, "#d97706");
  createClass(ontology.id, "Plan", "A structured plan or strategy", undefined, "#0284c7");
  createClass(ontology.id, "Document", "A document or note", undefined, "#64748b");
  createClass(ontology.id, "Action", "An actionable task or step", undefined, "#059669");

  // Create default properties
  createProperty(ontology.id, "relatesTo", "object", "Generic relation");
  createProperty(ontology.id, "clarifiesInto", "object", "Clarifies into another concept");
  createProperty(ontology.id, "generates", "object", "Generates or produces");
  createProperty(ontology.id, "breaksDownInto", "object", "Breaks down into sub-parts");
  createProperty(ontology.id, "includes", "object", "Includes or contains");
  createProperty(ontology.id, "description", "datatype", "Textual description", undefined, undefined, "xsd:string");

  // Save registry
  const newRegistry: OntologyRegistry = {
    activeOntologyId: ontology.id,
    ontologies: { [ontology.id]: ontology },
  };
  saveOntologyRegistry(newRegistry);
  return newRegistry;
}

// Initialize ontology registry table alongside legacy registry
export function initOntologyRegistryTable(): void {
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS ontology_registry (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      active_ontology_id TEXT
    );
  `);
}
