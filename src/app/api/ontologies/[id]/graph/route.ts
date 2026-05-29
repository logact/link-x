import { NextResponse } from "next/server";
import { getGraphData } from "../../../../lib/ontologyDb";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { nodes, edges } = getGraphData(id);
    return NextResponse.json({ nodes, edges });
  } catch (error) {
    console.error("Error fetching graph data:", error);
    return NextResponse.json(
      { error: "Failed to fetch graph data" },
      { status: 500 }
    );
  }
}
