"use server";

import { db } from "@/lib/db";
import { budgets, transactions } from "@/lib/schema";
import { getSessionUser } from "@/lib/session";
import { eq, and, gte, lte, sql } from "drizzle-orm";
import { startOfMonth, endOfMonth } from "date-fns";

// Mock budgets database
let mockBudgets = [
  { id: "1", category: "Food & Dining", spent: 450, limit: 600, icon: "🍕", color: "bg-chart-1" },
  { id: "2", category: "Transportation", spent: 180, limit: 300, icon: "🚗", color: "bg-chart-2" },
  { id: "3", category: "Entertainment", spent: 120, limit: 200, icon: "🎬", color: "bg-chart-3" },
  { id: "4", category: "Shopping", spent: 320, limit: 400, icon: "🛍️", color: "bg-chart-4" },
  { id: "5", category: "Utilities", spent: 150, limit: 200, icon: "💡", color: "bg-chart-5" },
  { id: "6", category: "Health & Fitness", spent: 85, limit: 150, icon: "💪", color: "bg-chart-1" },
  { id: "7", category: "Travel", spent: 200, limit: 500, icon: "✈️", color: "bg-chart-2" },
  { id: "8", category: "Education", spent: 75, limit: 100, icon: "📚", color: "bg-chart-3" },
];

const categoryIcons: Record<string, string> = {
  "Food & Dining": "🍕",
  "Transportation": "🚗",
  "Entertainment": "🎬",
  "Shopping": "🛍️",
  "Utilities": "💡",
  "Health & Fitness": "💪",
  "Travel": "✈️",
  "Education": "📚",
  "Subscriptions": "📱",
  "Other": "📦",
};

export async function getBudgetsData() {
  const user = await getSessionUser();
  if (!user) {
    throw new Error("Unauthorized");
  }

  // Fallback to mock data if db is not connected
  if (!db || user.isMock) {
    const totalBudget = mockBudgets.reduce((sum, b) => sum + b.limit, 0);
    const totalSpent = mockBudgets.reduce((sum, b) => sum + b.spent, 0);
    const remaining = totalBudget - totalSpent;

    return {
      totalBudget,
      totalSpent,
      remaining,
      budgets: mockBudgets,
    };
  }

  try {
    const userId = user.id;

    // Fetch user budgets
    const userBudgets = await db
      .select()
      .from(budgets)
      .where(eq(budgets.userId, userId));

    // Fetch current month's transactions
    const now = new Date();
    const currentMonthStart = startOfMonth(now);
    const currentMonthEnd = endOfMonth(now);

    const currentMonthExpenses = await db
      .select()
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.type, "expense"),
          gte(transactions.date, currentMonthStart),
          lte(transactions.date, currentMonthEnd)
        )
      );

    // Map through budgets to compute spent per category
    const budgetsWithSpent = userBudgets.map((b, idx) => {
      const categorySpent = currentMonthExpenses
        .filter(tx => tx.category.toLowerCase() === b.category.toLowerCase())
        .reduce((sum, tx) => sum + Math.abs(tx.amount), 0);

      return {
        id: b.id,
        category: b.category,
        spent: categorySpent,
        limit: b.limitAmount,
        icon: categoryIcons[b.category] || "📦",
        color: `bg-chart-${(idx % 5) + 1}`,
      };
    });

    const totalBudget = budgetsWithSpent.reduce((sum, b) => sum + b.limit, 0);
    const totalSpent = budgetsWithSpent.reduce((sum, b) => sum + b.spent, 0);
    const remaining = totalBudget - totalSpent;

    return {
      totalBudget,
      totalSpent,
      remaining,
      budgets: budgetsWithSpent.length > 0 ? budgetsWithSpent : (user.isMock ? mockBudgets : []),
    };
  } catch (error) {
    console.error("Database error in getBudgetsData:", error);
    // Fallback to mock data on DB query failure
    const totalBudget = mockBudgets.reduce((sum, b) => sum + b.limit, 0);
    const totalSpent = mockBudgets.reduce((sum, b) => sum + b.spent, 0);
    return {
      totalBudget,
      totalSpent,
      remaining: totalBudget - totalSpent,
      budgets: mockBudgets,
    };
  }
}

export async function createOrUpdateBudget(category: string, limitAmount: number) {
  const user = await getSessionUser();
  if (!user) {
    throw new Error("Unauthorized");
  }

  const now = new Date();
  const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  // Fallback to mock data operations
  if (!db || user.isMock) {
    const existingIndex = mockBudgets.findIndex(b => b.category.toLowerCase() === category.toLowerCase());
    if (existingIndex > -1) {
      mockBudgets[existingIndex].limit = limitAmount;
    } else {
      mockBudgets.push({
        id: Math.random().toString(),
        category,
        spent: 0,
        limit: limitAmount,
        icon: categoryIcons[category] || "📦",
        color: `bg-chart-${(mockBudgets.length % 5) + 1}`,
      });
    }
    return { success: true };
  }

  try {
    const userId = user.id;

    // Check if budget exists for this user, category, and month
    const existingBudget = await db
      .select()
      .from(budgets)
      .where(
        and(
          eq(budgets.userId, userId),
          eq(budgets.category, category),
          eq(budgets.month, currentMonthStr)
        )
      )
      .limit(1);

    if (existingBudget.length > 0) {
      // Update
      await db
        .update(budgets)
        .set({
          limitAmount,
          updatedAt: new Date(),
        })
        .where(eq(budgets.id, existingBudget[0].id));
    } else {
      // Create
      await db.insert(budgets).values({
        id: crypto.randomUUID(),
        userId,
        category,
        limitAmount,
        month: currentMonthStr,
      });
    }

    return { success: true };
  } catch (error) {
    console.error("Database error in createOrUpdateBudget:", error);
    return { success: false, error: (error as Error).message };
  }
}
