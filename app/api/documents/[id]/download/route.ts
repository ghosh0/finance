import { NextRequest, NextResponse } from "next/server";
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
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="mock_document_${id}.txt"`,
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
        "Content-Disposition": `attachment; filename="${encodeURIComponent(doc.name)}"`,
      },
    });
  } catch (error) {
    console.error("Download failed:", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}
export const dynamic = "force-dynamic";
