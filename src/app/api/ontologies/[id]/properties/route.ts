import { NextResponse } from "next/server";
import { getPropertiesByOntology, createProperty } from "../../../../lib/ontologyDb";
import type { PropertyType } from "../../../../lib/ontologyTypes";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const properties = getPropertiesByOntology(id);
    return NextResponse.json({ properties });
  } catch (error) {
    console.error("Error fetching properties:", error);
    return NextResponse.json(
      { error: "Failed to fetch properties" },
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
      label,
      propertyType,
      description,
      domainClassId,
      rangeClassId,
      rangeDatatype,
    } = await request.json();

    if (!label || typeof label !== "string") {
      return NextResponse.json(
        { error: "Label is required" },
        { status: 400 }
      );
    }
    if (!propertyType || (propertyType !== "object" && propertyType !== "datatype")) {
      return NextResponse.json(
        { error: "Valid propertyType (object or datatype) is required" },
        { status: 400 }
      );
    }

    const prop = createProperty(
      id,
      label,
      propertyType as PropertyType,
      description,
      domainClassId,
      rangeClassId,
      rangeDatatype
    );
    return NextResponse.json({ property: prop }, { status: 201 });
  } catch (error) {
    console.error("Error creating property:", error);
    return NextResponse.json(
      { error: "Failed to create property" },
      { status: 500 }
    );
  }
}
