import { NextRequest, NextResponse } from "next/server";
import { getNotifications, dismissNotification, markAllNotificationsAsRead } from "@/app/actions/notifications";

export async function GET() {
  try {
    const data = await getNotifications();
    return NextResponse.json(data);
  } catch (error) {
    console.error("GET /api/notifications failed:", error);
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
    const { action, id } = body;

    if (action === "mark-all-read") {
      const result = await markAllNotificationsAsRead();
      return NextResponse.json(result);
    }

    if (action === "dismiss") {
      if (!id) {
        return NextResponse.json({ error: "Missing notification id for dismiss action" }, { status: 400 });
      }
      const result = await dismissNotification(id);
      return NextResponse.json(result);
    }

    return NextResponse.json({ error: `Invalid action: ${action}` }, { status: 400 });
  } catch (error) {
    console.error("POST /api/notifications failed:", error);
    const message = (error as Error).message;
    if (message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
export const dynamic = "force-dynamic";
