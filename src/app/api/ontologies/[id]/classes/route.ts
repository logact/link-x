import { NextResponse } from "next/server";
import {
  getClassesByOntology,
  createClass,
  getClassHierarchy,
} from "../../../../lib/ontologyDb";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const includeHierarchy = searchParams.get("hierarchy") === "true";

    if (includeHierarchy) {
      const hierarchy = getClassHierarchy(id);
      return NextResponse.json({ classes: hierarchy });
    }

    const classes = getClassesByOntology(id);
    return NextResponse.json({ classes });
  } catch (error) {
    console.error("Error fetching classes:", error);
    return NextResponse.json(
      { error: "Failed to fetch classes" },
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
    const { label, description, superclassId, color, icon } =
      await request.json();

    if (!label || typeof label !== "string") {
      return NextResponse.json(
        { error: "Label is required" },
        { status: 400 }
      );
    }

    const cls = createClass(
      id,
      label,
      description,
      superclassId,
      color,
      icon
    );
    return NextResponse.json({ class: cls }, { status: 201 });
  } catch (error) {
    console.error("Error creating class:", error);
    return NextResponse.json(
      { error: "Failed to create class" },
      { status: 500 }
    );
  }
}
