import { NextResponse } from "next/server";
import {
  getClassById,
  updateClass,
  deleteClass,
  getClassAncestors,
  getClassesByOntology,
} from "../../../lib/ontologyDb";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ classId: string }> }
) {
  try {
    const { classId } = await params;
    const cls = getClassById(classId);
    if (!cls) {
      return NextResponse.json(
        { error: "Class not found" },
        { status: 404 }
      );
    }

    // Populate ancestors and subclasses
    const ancestors = getClassAncestors(classId);
    const allClasses = getClassesByOntology(cls.ontologyId);
    const subclasses = allClasses.filter((c) => c.superclassId === classId);

    return NextResponse.json({
      ...cls,
      ancestors,
      subclasses,
    });
  } catch (error) {
    console.error("Error fetching class:", error);
    return NextResponse.json(
      { error: "Failed to fetch class" },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ classId: string }> }
) {
  try {
    const { classId } = await params;
    const body = await request.json();
    const existing = getClassById(classId);
    if (!existing) {
      return NextResponse.json(
        { error: "Class not found" },
        { status: 404 }
      );
    }
    updateClass(classId, body);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating class:", error);
    return NextResponse.json(
      { error: "Failed to update class" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ classId: string }> }
) {
  try {
    const { classId } = await params;
    deleteClass(classId);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting class:", error);
    return NextResponse.json(
      { error: "Failed to delete class" },
      { status: 500 }
    );
  }
}
