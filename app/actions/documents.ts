"use server";

import { db } from "@/lib/db";
import { documents } from "@/lib/schema";
import { getSessionUser } from "@/lib/session";
import { eq, and } from "drizzle-orm";
import { mkdir, writeFile, unlink } from "fs/promises";
import { join } from "path";

// Mock documents array
let mockDocs = [
  { id: "1", name: "Tax_Return_2025.pdf", type: "pdf", size: "2.4 MB", uploaded: "Jun 28, 2026", category: "Tax Documents", filePath: "" },
  { id: "2", name: "Bank_Statement_June.pdf", type: "pdf", size: "1.2 MB", uploaded: "Jun 25, 2026", category: "Bank Statements", filePath: "" },
  { id: "3", name: "Investment_Portfolio.xlsx", type: "xlsx", size: "856 KB", uploaded: "Jun 20, 2026", category: "Investments", filePath: "" },
  { id: "4", name: "Receipt_Amazon.png", type: "png", size: "234 KB", uploaded: "Jun 18, 2026", category: "Receipts", filePath: "" },
  { id: "5", name: "Insurance_Policy.pdf", type: "pdf", size: "3.1 MB", uploaded: "Jun 15, 2026", category: "Insurance", filePath: "" },
  { id: "6", name: "Budget_Template.xlsx", type: "xlsx", size: "128 KB", uploaded: "Jun 12, 2026", category: "Other", filePath: "" },
  { id: "7", name: "Invoice_ClientA.pdf", type: "pdf", size: "456 KB", uploaded: "Jun 10, 2026", category: "Invoices", filePath: "" },
  { id: "8", name: "Monthly_Report.xlsx", type: "xlsx", size: "1.8 MB", uploaded: "Jun 05, 2026", category: "Other", filePath: "" },
];

// Helper to format bytes
function formatBytes(bytes: number, decimals = 1) {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + " " + sizes[i];
}

export async function getDocuments() {
  const user = await getSessionUser();
  if (!user) {
    throw new Error("Unauthorized");
  }

  // Fallback to mock data if db is not connected
  if (!db || user.isMock) {
    // Return structured list
    return {
      documents: mockDocs,
      folders: getFoldersFromDocs(mockDocs),
    };
  }

  try {
    const userId = user.id;

    // Fetch user documents from database
    const dbDocs = await db
      .select()
      .from(documents)
      .where(eq(documents.userId, userId));

    const formattedDocs = dbDocs.map(doc => ({
      id: doc.id,
      name: doc.name,
      type: doc.type,
      size: doc.size,
      uploaded: doc.uploadedAt.toISOString().split("T")[0],
      category: doc.category,
      filePath: doc.filePath,
    }));

    const finalDocs = formattedDocs.length > 0 ? formattedDocs : (user.isMock ? mockDocs : []);

    return {
      documents: finalDocs,
      folders: getFoldersFromDocs(finalDocs),
    };
  } catch (error) {
    console.error("Database error in getDocuments:", error);
    return {
      documents: mockDocs,
      folders: getFoldersFromDocs(mockDocs),
    };
  }
}

function getFoldersFromDocs(docs: any[]) {
  const folderCounts: Record<string, number> = {};
  docs.forEach(doc => {
    folderCounts[doc.category] = (folderCounts[doc.category] || 0) + 1;
  });

  const categoriesList = [
    "Tax Documents",
    "Bank Statements",
    "Investments",
    "Receipts",
    "Insurance",
    "Invoices",
  ];

  // Include all standard categories and any others found
  const allCategories = Array.from(new Set([...categoriesList, ...Object.keys(folderCounts)]));

  return allCategories.map((name, idx) => ({
    id: idx + 1,
    name,
    count: folderCounts[name] || 0,
  }));
}

export async function uploadDocument(formData: FormData) {
  const user = await getSessionUser();
  if (!user) {
    throw new Error("Unauthorized");
  }

  const file = formData.get("file") as File;
  const category = (formData.get("category") as string) || "Other";

  if (!file) {
    return { success: false, error: "No file provided" };
  }

  try {
    const filename = `${Date.now()}-${file.name}`;
    const uploadsDir = join(process.cwd(), "uploads");
    
    // Create local directory if not exists
    await mkdir(uploadsDir, { recursive: true });

    // Save file on disk
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const filePath = join(uploadsDir, filename);
    await writeFile(filePath, buffer);

    const docId = crypto.randomUUID();
    const formattedSize = formatBytes(file.size);
    const fileType = file.name.split(".").pop() || "unknown";

    if (!db || user.isMock) {
      const newDoc = {
        id: docId,
        name: file.name,
        type: fileType,
        size: formattedSize,
        uploaded: new Date().toISOString().split("T")[0],
        category,
        filePath,
      };
      mockDocs = [newDoc, ...mockDocs];
      return { success: true, document: newDoc };
    }

    await db.insert(documents).values({
      id: docId,
      userId: user.id,
      name: file.name,
      size: formattedSize,
      type: fileType,
      category,
      filePath,
    });

    return { success: true, id: docId };
  } catch (error) {
    console.error("Error uploading document:", error);
    return { success: false, error: (error as Error).message };
  }
}

export async function deleteDocument(id: string) {
  const user = await getSessionUser();
  if (!user) {
    throw new Error("Unauthorized");
  }

  if (!db || user.isMock) {
    const docToDelete = mockDocs.find(d => d.id === id);
    if (docToDelete && docToDelete.filePath) {
      try {
        await unlink(docToDelete.filePath);
      } catch (err) {
        console.error("Error deleting local file:", err);
      }
    }
    mockDocs = mockDocs.filter(d => d.id !== id);
    return { success: true };
  }

  try {
    // Fetch document info to get file path
    const docList = await db
      .select()
      .from(documents)
      .where(and(eq(documents.id, id), eq(documents.userId, user.id)))
      .limit(1);

    if (docList.length === 0) {
      return { success: false, error: "Document not found" };
    }

    const doc = docList[0];

    // Delete from database
    await db
      .delete(documents)
      .where(and(eq(documents.id, id), eq(documents.userId, user.id)));

    // Delete local file from disk
    try {
      await unlink(doc.filePath);
    } catch (err) {
      console.error("Local file already removed or delete failed:", err);
    }

    return { success: true };
  } catch (error) {
    console.error("Database error in deleteDocument:", error);
    return { success: false, error: (error as Error).message };
  }
}
