import { NextResponse } from "next/server";
import {
  getOntologyById,
  getClassesByOntology,
  getPropertiesByOntology,
  getInstancesByOntology,
  getStatementsByOntology,
} from "../../../../lib/ontologyDb";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const format = searchParams.get("format") ?? "turtle";

    const ontology = getOntologyById(id);
    if (!ontology) {
      return NextResponse.json(
        { error: "Ontology not found" },
        { status: 404 }
      );
    }

    const classes = getClassesByOntology(id);
    const properties = getPropertiesByOntology(id);
    const instances = getInstancesByOntology(id);
    const statements = getStatementsByOntology(id);

    if (format === "jsonld") {
      const jsonld = {
        "@context": {
          onto: ontology.baseUri,
          rdfs: "http://www.w3.org/2000/01/rdf-schema#",
          rdf: "http://www.w3.org/1999/02/22-rdf-syntax-ns#",
          owl: "http://www.w3.org/2002/07/owl#",
        },
        "@id": ontology.iri,
        "@type": "owl:Ontology",
        "rdfs:label": ontology.label,
        "rdfs:comment": ontology.description,
        classes: classes.map((c) => ({
          "@id": c.iri,
          "@type": "owl:Class",
          "rdfs:label": c.label,
          "rdfs:comment": c.description,
        })),
        properties: properties.map((p) => ({
          "@id": p.iri,
          "@type":
            p.propertyType === "object" ? "owl:ObjectProperty" : "owl:DatatypeProperty",
          "rdfs:label": p.label,
          "rdfs:comment": p.description,
        })),
        instances: instances.map((i) => ({
          "@id": i.iri,
          "@type": i.classId,
          "rdfs:label": i.label,
        })),
        statements: statements.map((s) => ({
          "@type": "rdf:Statement",
          subject: s.subjectId,
          predicate: s.propertyId,
          object: s.objectId ?? s.valueLiteral,
        })),
      };
      return NextResponse.json({ format: "jsonld", data: JSON.stringify(jsonld, null, 2) });
    }

    // Turtle placeholder
    let turtle = `# ${ontology.label}\n`;
    turtle += `# ${ontology.description ?? ""}\n`;
    turtle += `@prefix onto: <${ontology.baseUri}> .\n`;
    turtle += `@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .\n`;
    turtle += `@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .\n`;
    turtle += `@prefix owl: <http://www.w3.org/2002/07/owl#> .\n\n`;

    turtle += `<${ontology.iri}> a owl:Ontology ;\n`;
    turtle += `  rdfs:label "${ontology.label}" ;\n`;
    if (ontology.description) {
      turtle += `  rdfs:comment "${ontology.description}" ;\n`;
    }
    turtle += `  .\n\n`;

    for (const cls of classes) {
      turtle += `<${cls.iri}> a owl:Class ;\n`;
      turtle += `  rdfs:label "${cls.label}" ;\n`;
      if (cls.description) turtle += `  rdfs:comment "${cls.description}" ;\n`;
      turtle += `  .\n\n`;
    }

    for (const prop of properties) {
      const type = prop.propertyType === "object" ? "owl:ObjectProperty" : "owl:DatatypeProperty";
      turtle += `<${prop.iri}> a ${type} ;\n`;
      turtle += `  rdfs:label "${prop.label}" ;\n`;
      if (prop.description) turtle += `  rdfs:comment "${prop.description}" ;\n`;
      turtle += `  .\n\n`;
    }

    for (const inst of instances) {
      turtle += `<${inst.iri ?? inst.id}> a <${classes.find((c) => c.id === inst.classId)?.iri ?? "owl:Thing"}> ;\n`;
      turtle += `  rdfs:label "${inst.label}" ;\n`;
      turtle += `  .\n\n`;
    }

    for (const stmt of statements) {
      const subj = instances.find((i) => i.id === stmt.subjectId);
      const prop = properties.find((p) => p.id === stmt.propertyId);
      const obj = stmt.objectId
        ? instances.find((i) => i.id === stmt.objectId)
        : null;
      if (subj && prop) {
        turtle += `<${subj.iri ?? subj.id}> <${prop.iri}> `;
        if (obj) {
          turtle += `<${obj.iri ?? obj.id}> .\n`;
        } else if (stmt.valueLiteral) {
          turtle += `"${stmt.valueLiteral}" .\n`;
        }
      }
    }

    return NextResponse.json({ format: "turtle", data: turtle });
  } catch (error) {
    console.error("Error exporting ontology:", error);
    return NextResponse.json(
      { error: "Failed to export ontology" },
      { status: 500 }
    );
  }
}
