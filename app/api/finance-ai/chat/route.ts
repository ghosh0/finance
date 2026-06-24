import { NextRequest, NextResponse } from "next/server";
import { getChatHistory, chatWithAI } from "@/app/actions/finance-ai";

export async function GET() {
  try {
    const history = await getChatHistory();
    return NextResponse.json(history);
  } catch (error) {
    console.error("GET /api/finance-ai/chat failed:", error);
    const message = (error as Error).message;
    if (message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { message } = body;
    if (!message) {
      return NextResponse.json({ error: "Missing message field" }, { status: 400 });
    }

    const reply = await chatWithAI(message);
    return NextResponse.json(reply);
  } catch (error) {
    console.error("POST /api/finance-ai/chat failed:", error);
    const message = (error as Error).message;
    if (message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
export const dynamic = "force-dynamic";
