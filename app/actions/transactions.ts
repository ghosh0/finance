"use server";

import { db } from "@/lib/db";
import { transactions, financialAccounts } from "@/lib/schema";
import { getSessionUser } from "@/lib/session";
import { eq, and, or, ilike, sql, gte, lte, desc } from "drizzle-orm";

// Mock Database in memory for fallback session
let mockTransactions = [
  { id: "1", name: "Salary Deposit", amount: 5200.00, type: "income", date: "2026-07-01", category: "Income", account: "Checking", status: "completed" },
  { id: "2", name: "Amazon Purchase", amount: -89.99, type: "expense", date: "2026-06-30", category: "Shopping", account: "Credit Card", status: "completed" },
  { id: "3", name: "Netflix Subscription", amount: -15.99, type: "expense", date: "2026-06-28", category: "Entertainment", account: "Credit Card", status: "completed" },
  { id: "4", name: "Uber Ride", amount: -24.50, type: "expense", date: "2026-06-27", category: "Transport", account: "Credit Card", status: "completed" },
  { id: "5", name: "Grocery Store", amount: -156.32, type: "expense", date: "2026-06-25", category: "Food & Dining", account: "Checking", status: "completed" },
  { id: "6", name: "Freelance Payment", amount: 850.00, type: "income", date: "2026-06-23", category: "Income", account: "Checking", status: "completed" },
  { id: "7", name: "Electric Bill", amount: -125.00, type: "expense", date: "2026-06-20", category: "Utilities", account: "Checking", status: "completed" },
  { id: "8", name: "Restaurant Dinner", amount: -78.50, type: "expense", date: "2026-06-18", category: "Food & Dining", account: "Credit Card", status: "completed" },
  { id: "9", name: "Gym Membership", amount: -45.00, type: "expense", date: "2026-06-15", category: "Health & Fitness", account: "Checking", status: "completed" },
  { id: "10", name: "Dividend Income", amount: 125.50, type: "income", date: "2026-06-12", category: "Income", account: "Investment", status: "completed" },
  { id: "11", name: "Amazon Purchase", amount: -234.99, type: "expense", date: "2026-06-10", category: "Shopping", account: "Credit Card", status: "completed" },
  { id: "12", name: "Spotify Premium", amount: -9.99, type: "expense", date: "2026-06-08", category: "Entertainment", account: "Credit Card", status: "pending" },
];

export interface GetTransactionsParams {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
  type?: string;
}

export async function getTransactions(params: GetTransactionsParams = {}) {
  const user = await getSessionUser();
  if (!user) {
    throw new Error("Unauthorized");
  }

  const page = params.page || 1;
  const limit = params.limit || 10;
  const search = params.search || "";
  const category = params.category || "All";
  const type = params.type || "all";
  const offset = (page - 1) * limit;

  // Fallback if db is not connected
  if (!db || user.isMock) {
    let filtered = [...mockTransactions];

    // Filter by search query
    if (search.trim()) {
      filtered = filtered.filter(tx =>
        tx.name.toLowerCase().includes(search.toLowerCase())
      );
    }

    // Filter by category
    if (category !== "All") {
      filtered = filtered.filter(tx =>
        tx.category.toLowerCase() === category.toLowerCase()
      );
    }

    // Filter by type
    if (type !== "all") {
      filtered = filtered.filter(tx => tx.type === type);
    }

    const total = filtered.length;
    const paginated = filtered.slice(offset, offset + limit);

    return {
      transactions: paginated,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  try {
    const userId = user.id;

    // Build query conditions
    const conditions = [eq(transactions.userId, userId)];

    if (search.trim()) {
      conditions.push(ilike(transactions.name, `%${search}%`));
    }

    if (category !== "All") {
      conditions.push(eq(transactions.category, category));
    }

    if (type !== "all") {
      conditions.push(eq(transactions.type, type));
    }

    const whereClause = and(...conditions);

    // Fetch total count
    const countResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(transactions)
      .where(whereClause);
    
    const total = Number(countResult[0]?.count || 0);

    // Fetch paginated transactions and join with account info
    const dbTransactions = await db
      .select({
        id: transactions.id,
        name: transactions.name,
        amount: transactions.amount,
        type: transactions.type,
        date: transactions.date,
        category: transactions.category,
        status: transactions.status,
        notes: transactions.notes,
        accountName: financialAccounts.name,
      })
      .from(transactions)
      .leftJoin(financialAccounts, eq(transactions.accountId, financialAccounts.id))
      .where(whereClause)
      .orderBy(desc(transactions.date))
      .limit(limit)
      .offset(offset);

    const formattedTransactions = dbTransactions.map(tx => ({
      id: tx.id,
      name: tx.name,
      amount: tx.amount,
      type: tx.type,
      date: tx.date.toISOString().split("T")[0],
      category: tx.category,
      account: tx.accountName || "N/A",
      status: tx.status,
      notes: tx.notes || "",
    }));

    return {
      transactions: formattedTransactions,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  } catch (error) {
    console.error("Database error in getTransactions:", error);
    // Fallback to mock data operations on DB query failure
    let filtered = [...mockTransactions];
    if (search.trim()) {
      filtered = filtered.filter(tx => tx.name.toLowerCase().includes(search.toLowerCase()));
    }
    if (category !== "All") {
      filtered = filtered.filter(tx => tx.category.toLowerCase() === category.toLowerCase());
    }
    if (type !== "all") {
      filtered = filtered.filter(tx => tx.type === type);
    }
    const total = filtered.length;
    return {
      transactions: filtered.slice(offset, offset + limit),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }
}

export interface CreateTransactionData {
  name: string;
  amount: number;
  type: "income" | "expense";
  date: string;
  category: string;
  accountId?: string;
  notes?: string;
}

export async function createTransaction(data: CreateTransactionData) {
  const user = await getSessionUser();
  if (!user) {
    throw new Error("Unauthorized");
  }

  // Fallback to mock data insertion
  if (!db || user.isMock) {
    const newTx = {
      id: Math.random().toString(),
      name: data.name,
      amount: data.type === "expense" ? -Math.abs(data.amount) : Math.abs(data.amount),
      type: data.type,
      date: data.date,
      category: data.category,
      account: "Checking", // Default mock account name
      status: "completed",
      notes: data.notes || "",
    };
    mockTransactions = [newTx, ...mockTransactions];
    return { success: true, transaction: newTx };
  }

  try {
    const userId = user.id;
    const txId = crypto.randomUUID();
    const finalAmount = data.type === "expense" ? -Math.abs(data.amount) : Math.abs(data.amount);

    // 1. Insert transaction
    await db.insert(transactions).values({
      id: txId,
      userId,
      accountId: data.accountId || null,
      name: data.name,
      amount: finalAmount,
      type: data.type,
      date: new Date(data.date),
      category: data.category,
      status: "completed",
      notes: data.notes || null,
    });

    // 2. Adjust account balance if accountId is provided
    if (data.accountId) {
      await db
        .update(financialAccounts)
        .set({
          balance: sql`${financialAccounts.balance} + ${finalAmount}`,
          updatedAt: new Date(),
        })
        .where(and(eq(financialAccounts.id, data.accountId), eq(financialAccounts.userId, userId)));
    }

    return { success: true, id: txId };
  } catch (error) {
    console.error("Database error in createTransaction:", error);
    return { success: false, error: (error as Error).message };
  }
}
