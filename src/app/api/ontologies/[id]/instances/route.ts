import { NextResponse } from "next/server";
import {
  getInstancesByOntology,
  createInstance,
  searchInstances,
} from "../../../../lib/ontologyDb";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const classId = searchParams.get("classId") ?? undefined;
    const search = searchParams.get("search") ?? undefined;

    let instances;
    if (search) {
      instances = searchInstances(id, search);
    } else {
      instances = getInstancesByOntology(id, classId);
    }

    return NextResponse.json({ instances });
  } catch (error) {
    console.error("Error fetching instances:", error);
    return NextResponse.json(
      { error: "Failed to fetch instances" },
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
    const { label, classId, description, position } = await request.json();

    if (!label || typeof label !== "string") {
      return NextResponse.json(
        { error: "Label is required" },
        { status: 400 }
      );
    }
    if (!classId || typeof classId !== "string") {
      return NextResponse.json(
        { error: "classId is required" },
        { status: 400 }
      );
    }

    const instance = createInstance(
      id,
      label,
      classId,
      description,
      position
    );
    return NextResponse.json({ instance }, { status: 201 });
  } catch (error) {
    console.error("Error creating instance:", error);
    return NextResponse.json(
      { error: "Failed to create instance" },
      { status: 500 }
    );
  }
}
