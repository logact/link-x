import { NextResponse } from "next/server";
import {
  getInstanceById,
  updateInstance,
  deleteInstance,
  getClassById,
  getStatementsByOntology,
} from "../../../lib/ontologyDb";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ instanceId: string }> }
) {
  try {
    const { instanceId } = await params;
    const instance = getInstanceById(instanceId);
    if (!instance) {
      return NextResponse.json(
        { error: "Instance not found" },
        { status: 404 }
      );
    }

    // Populate class
    const cls = instance.classId ? getClassById(instance.classId) : undefined;

    // Populate outgoing and incoming statements
    const allStatements = getStatementsByOntology(instance.ontologyId);
    const outgoingStatements = allStatements.filter(
      (s) => s.subjectId === instanceId
    );
    const incomingStatements = allStatements.filter(
      (s) => s.objectId === instanceId
    );

    return NextResponse.json({
      ...instance,
      class: cls,
      outgoingStatements,
      incomingStatements,
    });
  } catch (error) {
    console.error("Error fetching instance:", error);
    return NextResponse.json(
      { error: "Failed to fetch instance" },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ instanceId: string }> }
) {
  try {
    const { instanceId } = await params;
    const body = await request.json();
    const existing = getInstanceById(instanceId);
    if (!existing) {
      return NextResponse.json(
        { error: "Instance not found" },
        { status: 404 }
      );
    }
    updateInstance(instanceId, body);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating instance:", error);
    return NextResponse.json(
      { error: "Failed to update instance" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ instanceId: string }> }
) {
  try {
    const { instanceId } = await params;
    deleteInstance(instanceId);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting instance:", error);
    return NextResponse.json(
      { error: "Failed to delete instance" },
      { status: 500 }
    );
  }
}
