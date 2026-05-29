import { NextResponse } from "next/server";
import {
  getOntologyById,
  updateOntology,
  deleteOntology,
} from "../../../lib/ontologyDb";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const ontology = getOntologyById(id);
    if (!ontology) {
      return NextResponse.json(
        { error: "Ontology not found" },
        { status: 404 }
      );
    }
    return NextResponse.json({ ontology });
  } catch (error) {
    console.error("Error fetching ontology:", error);
    return NextResponse.json(
      { error: "Failed to fetch ontology" },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const existing = getOntologyById(id);
    if (!existing) {
      return NextResponse.json(
        { error: "Ontology not found" },
        { status: 404 }
      );
    }
    updateOntology(id, body);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating ontology:", error);
    return NextResponse.json(
      { error: "Failed to update ontology" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    deleteOntology(id);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting ontology:", error);
    return NextResponse.json(
      { error: "Failed to delete ontology" },
      { status: 500 }
    );
  }
}
