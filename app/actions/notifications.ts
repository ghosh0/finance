"use server";

import { db } from "@/lib/db";
import { notifications } from "@/lib/schema";
import { getSessionUser } from "@/lib/session";
import { eq, and, desc } from "drizzle-orm";

// Mock notifications database
let mockNotifications = [
  { id: "1", type: "transaction", title: "Large Transaction Detected", message: "A transaction of $1,250.00 was made on your Credit Card. Was this you?", time: "5 minutes ago", read: false, color: "text-chart-1" },
  { id: "2", type: "budget", title: "Budget Alert: Food & Dining", message: "You've used 85% of your Food & Dining budget for this month.", time: "1 hour ago", read: false, color: "text-warning" },
  { id: "3", type: "success", title: "Savings Goal Achieved", message: "Congratulations! You've reached your Emergency Fund goal of $8,000.", time: "2 hours ago", read: true, color: "text-success" },
  { id: "4", type: "trend", title: "Spending Trend Alert", message: "Your shopping expenses increased by 25% compared to last month.", time: "3 hours ago", read: true, color: "text-chart-4" },
  { id: "5", type: "income", title: "Income Received", message: "Salary deposit of $5,200.00 was credited to your Checking account.", time: "Yesterday", read: true, color: "text-success" },
  { id: "6", type: "reminder", title: "Upcoming Bill", message: "Your Netflix subscription ($15.99) is due in 2 days.", time: "Yesterday", read: true, color: "text-chart-2" },
  { id: "7", type: "info", title: "New Feature Available", message: "AI-powered budget recommendations are now available. Try them out!", time: "2 days ago", read: true, color: "text-primary" },
  { id: "8", type: "investment", title: "Investment Update", message: "Your portfolio gained 2.3% this week. Keep up the good work!", time: "3 days ago", read: true, color: "text-chart-3" },
];

export async function getNotifications() {
  const user = await getSessionUser();
  if (!user) {
    throw new Error("Unauthorized");
  }

  // Fallback if db is not connected
  if (!db || user.isMock) {
    const unread = mockNotifications.filter(n => !n.read);
    const alerts = mockNotifications.filter(n => ["budget", "transaction", "trend"].includes(n.type));
    const updates = mockNotifications.filter(n => ["success", "income", "reminder", "info", "investment"].includes(n.type));

    return {
      all: mockNotifications,
      unread,
      alerts,
      updates,
      unreadCount: unread.length,
    };
  }

  try {
    const userId = user.id;

    // Fetch user notifications from database
    const dbNotifications = await db
      .select()
      .from(notifications)
      .where(and(eq(notifications.userId, userId), eq(notifications.dismissed, false)))
      .orderBy(desc(notifications.createdAt));

    const formattedNotifications = dbNotifications.map(n => {
      // Format time elapsed
      const diffMs = Date.now() - n.createdAt.getTime();
      const diffMins = Math.floor(diffMs / (1000 * 60));
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
      
      let timeStr = "Just now";
      if (diffHours >= 24) {
        timeStr = `${Math.floor(diffHours / 24)} days ago`;
      } else if (diffHours > 0) {
        timeStr = `${diffHours} hour${diffHours > 1 ? "s" : ""} ago`;
      } else if (diffMins > 0) {
        timeStr = `${diffMins} min${diffMins > 1 ? "s" : ""} ago`;
      }

      // Assign type color
      let color = "text-primary";
      if (n.type === "budget" || n.type === "trend") color = "text-warning";
      if (n.type === "transaction") color = "text-chart-1";
      if (n.type === "success" || n.type === "income") color = "text-success";

      return {
        id: n.id,
        type: n.type,
        title: n.title,
        message: n.message,
        time: timeStr,
        read: n.read,
        color,
      };
    });

    const finalNotifications = formattedNotifications.length > 0 ? formattedNotifications : (user.isMock ? mockNotifications : []);

    const unread = finalNotifications.filter(n => !n.read);
    const alerts = finalNotifications.filter(n => ["budget", "transaction", "trend"].includes(n.type));
    const updates = finalNotifications.filter(n => ["success", "income", "reminder", "info", "investment"].includes(n.type));

    return {
      all: finalNotifications,
      unread,
      alerts,
      updates,
      unreadCount: unread.length,
    };
  } catch (error) {
    console.error("Database error in getNotifications:", error);
    return {
      all: mockNotifications,
      unread: mockNotifications.filter(n => !n.read),
      alerts: mockNotifications.filter(n => ["budget", "transaction", "trend"].includes(n.type)),
      updates: mockNotifications.filter(n => ["success", "income", "reminder", "info", "investment"].includes(n.type)),
      unreadCount: mockNotifications.filter(n => !n.read).length,
    };
  }
}

export async function dismissNotification(id: string) {
  const user = await getSessionUser();
  if (!user) {
    throw new Error("Unauthorized");
  }

  if (!db || user.isMock) {
    mockNotifications = mockNotifications.filter(n => n.id !== id);
    return { success: true };
  }

  try {
    await db
      .update(notifications)
      .set({
        dismissed: true,
      })
      .where(and(eq(notifications.id, id), eq(notifications.userId, user.id)));

    return { success: true };
  } catch (error) {
    console.error("Database error in dismissNotification:", error);
    return { success: false, error: (error as Error).message };
  }
}

export async function markAllNotificationsAsRead() {
  const user = await getSessionUser();
  if (!user) {
    throw new Error("Unauthorized");
  }

  if (!db || user.isMock) {
    mockNotifications = mockNotifications.map(n => ({ ...n, read: true }));
    return { success: true };
  }

  try {
    await db
      .update(notifications)
      .set({
        read: true,
      })
      .where(and(eq(notifications.userId, user.id), eq(notifications.read, false)));

    return { success: true };
  } catch (error) {
    console.error("Database error in markAllNotificationsAsRead:", error);
    return { success: false, error: (error as Error).message };
  }
}
