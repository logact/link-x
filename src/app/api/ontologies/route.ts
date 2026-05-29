import { NextResponse } from "next/server";
import { getAllOntologies, createOntology } from "../../lib/ontologyDb";

export async function GET() {
  try {
    const ontologies = getAllOntologies();
    return NextResponse.json({ ontologies });
  } catch (error) {
    console.error("Error fetching ontologies:", error);
    return NextResponse.json(
      { error: "Failed to fetch ontologies" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const { label, description, baseUri } = await request.json();
    if (!label || typeof label !== "string") {
      return NextResponse.json(
        { error: "Label is required" },
        { status: 400 }
      );
    }
    const ontology = createOntology(label, description, baseUri);
    return NextResponse.json({ ontology }, { status: 201 });
  } catch (error) {
    console.error("Error creating ontology:", error);
    return NextResponse.json(
      { error: "Failed to create ontology" },
      { status: 500 }
    );
  }
}
