import { NextResponse } from "next/server";
import {
  getStatementById,
  updateStatement,
  deleteStatement,
  getInstanceById,
  getPropertyById,
} from "../../../lib/ontologyDb";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ stmtId: string }> }
) {
  try {
    const { stmtId } = await params;
    const statement = getStatementById(stmtId);
    if (!statement) {
      return NextResponse.json(
        { error: "Statement not found" },
        { status: 404 }
      );
    }

    // Populate subject, property, object
    const subject = getInstanceById(statement.subjectId);
    const property = getPropertyById(statement.propertyId);
    const object = statement.objectId
      ? getInstanceById(statement.objectId)
      : undefined;

    return NextResponse.json({
      ...statement,
      subject,
      property,
      object,
    });
  } catch (error) {
    console.error("Error fetching statement:", error);
    return NextResponse.json(
      { error: "Failed to fetch statement" },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ stmtId: string }> }
) {
  try {
    const { stmtId } = await params;
    const body = await request.json();
    const existing = getStatementById(stmtId);
    if (!existing) {
      return NextResponse.json(
        { error: "Statement not found" },
        { status: 404 }
      );
    }
    updateStatement(stmtId, body);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating statement:", error);
    return NextResponse.json(
      { error: "Failed to update statement" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ stmtId: string }> }
) {
  try {
    const { stmtId } = await params;
    deleteStatement(stmtId);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting statement:", error);
    return NextResponse.json(
      { error: "Failed to delete statement" },
      { status: 500 }
    );
  }
}
