import { NextResponse } from "next/server";
import {
  getOntologyRegistry,
  saveOntologyRegistry,
  ensureOntologyRegistry,
} from "../../lib/ontologyDb";

export async function GET() {
  try {
    let registry = getOntologyRegistry();
    if (!registry) {
      registry = ensureOntologyRegistry();
    }
    return NextResponse.json({ registry });
  } catch (error) {
    console.error("Error fetching ontology registry:", error);
    return NextResponse.json(
      { error: "Failed to fetch registry" },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const { registry } = await request.json();
    saveOntologyRegistry(registry);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error saving ontology registry:", error);
    return NextResponse.json(
      { error: "Failed to save registry" },
      { status: 500 }
    );
  }
}
