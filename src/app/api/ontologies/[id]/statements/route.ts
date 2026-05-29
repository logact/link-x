import { NextResponse } from "next/server";
import {
  getStatementsByOntology,
  createStatement,
} from "../../../../lib/ontologyDb";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const subjectId = searchParams.get("subjectId") ?? undefined;
    const objectId = searchParams.get("objectId") ?? undefined;
    const propertyId = searchParams.get("propertyId") ?? undefined;

    const filters = { subjectId, objectId, propertyId };
    const statements = getStatementsByOntology(id, filters);

    return NextResponse.json({ statements });
  } catch (error) {
    console.error("Error fetching statements:", error);
    return NextResponse.json(
      { error: "Failed to fetch statements" },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const {
      subjectId,
      propertyId,
      objectId,
      valueLiteral,
      valueLang,
      valueDatatype,
    } = await request.json();

    if (!subjectId || typeof subjectId !== "string") {
      return NextResponse.json(
        { error: "subjectId is required" },
        { status: 400 }
      );
    }
    if (!propertyId || typeof propertyId !== "string") {
      return NextResponse.json(
        { error: "propertyId is required" },
        { status: 400 }
      );
    }

    const statement = createStatement(
      id,
      subjectId,
      propertyId,
      objectId,
      valueLiteral,
      valueLang,
      valueDatatype
    );
    return NextResponse.json({ statement }, { status: 201 });
  } catch (error) {
    console.error("Error creating statement:", error);
    return NextResponse.json(
      { error: "Failed to create statement" },
      { status: 500 }
    );
  }
}
