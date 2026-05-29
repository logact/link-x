import { NextResponse } from "next/server";
import {
  getPropertyById,
  updateProperty,
  deleteProperty,
  getClassById,
} from "../../../lib/ontologyDb";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ propId: string }> }
) {
  try {
    const { propId } = await params;
    const prop = getPropertyById(propId);
    if (!prop) {
      return NextResponse.json(
        { error: "Property not found" },
        { status: 404 }
      );
    }

    // Populate domainClass and rangeClass
    const domainClass = prop.domainClassId
      ? getClassById(prop.domainClassId)
      : undefined;
    const rangeClass = prop.rangeClassId
      ? getClassById(prop.rangeClassId)
      : undefined;

    return NextResponse.json({
      ...prop,
      domainClass,
      rangeClass,
    });
  } catch (error) {
    console.error("Error fetching property:", error);
    return NextResponse.json(
      { error: "Failed to fetch property" },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ propId: string }> }
) {
  try {
    const { propId } = await params;
    const body = await request.json();
    const existing = getPropertyById(propId);
    if (!existing) {
      return NextResponse.json(
        { error: "Property not found" },
        { status: 404 }
      );
    }
    updateProperty(propId, body);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating property:", error);
    return NextResponse.json(
      { error: "Failed to update property" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ propId: string }> }
) {
  try {
    const { propId } = await params;
    deleteProperty(propId);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting property:", error);
    return NextResponse.json(
      { error: "Failed to delete property" },
      { status: 500 }
    );
  }
}
