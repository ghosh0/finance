import { NextRequest, NextResponse } from "next/server";
import { getBudgetsData, createOrUpdateBudget } from "@/app/actions/budgets";

export async function GET() {
  try {
    const data = await getBudgetsData();
    return NextResponse.json(data);
  } catch (error) {
    console.error("GET /api/budgets failed:", error);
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
    const { category, limitAmount } = body;
    if (!category || limitAmount === undefined) {
      return NextResponse.json({ error: "Missing category or limitAmount" }, { status: 400 });
    }

    const result = await createOrUpdateBudget(category, parseFloat(limitAmount));
    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json(result);
  } catch (error) {
    console.error("POST /api/budgets failed:", error);
    const message = (error as Error).message;
    if (message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
export const dynamic = "force-dynamic";
