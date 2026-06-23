import { NextRequest, NextResponse } from "next/server";
import { deleteDocument } from "@/app/actions/documents";
import { db } from "@/lib/db";
import { documents } from "@/lib/schema";
import { getSessionUser } from "@/lib/session";
import { eq, and } from "drizzle-orm";
import { readFile } from "fs/promises";
import { existsSync } from "fs";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const { id } = await params;

  // Fallback to dummy file content when in mock mode
  if (!db || user.isMock) {
    const dummyContent = Buffer.from(`Mock document file content (ID: ${id})`);
    return new NextResponse(dummyContent, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": "inline",
      },
    });
  }

  try {
    const docList = await db
      .select()
      .from(documents)
      .where(and(eq(documents.id, id), eq(documents.userId, user.id)))
      .limit(1);

    if (docList.length === 0) {
      return new NextResponse("Document not found", { status: 404 });
    }

    const doc = docList[0];

    if (!existsSync(doc.filePath)) {
      return new NextResponse("File not found on disk", { status: 404 });
    }

    const fileBuffer = await readFile(doc.filePath);
    
    let contentType = "application/octet-stream";
    if (doc.type === "pdf") contentType = "application/pdf";
    else if (doc.type === "png") contentType = "image/png";
    else if (doc.type === "jpg" || doc.type === "jpeg") contentType = "image/jpeg";
    else if (doc.type === "xlsx") contentType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    return new NextResponse(fileBuffer, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `inline; filename="${encodeURIComponent(doc.name)}"`,
      },
    });
  } catch (error) {
    console.error("View failed:", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const result = await deleteDocument(id);
    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json(result);
  } catch (error) {
    console.error("DELETE /api/documents/[id] failed:", error);
    const message = (error as Error).message;
    if (message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export const dynamic = "force-dynamic";
