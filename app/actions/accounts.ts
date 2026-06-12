"use server";

import { db } from "@/lib/db";
import { financialAccounts } from "@/lib/schema";
import { getSessionUser } from "@/lib/session";
import { eq, and, sql } from "drizzle-orm";

interface MockAccount {
  id: string;
  name: string;
  bank: string;
  type: string;
  balance: number;
  currency: string;
  number: string;
  connected: boolean;
  change: number;
  interestRate?: number;
  limit?: number;
  color: string;
}

// Mock Database for fallback
let mockAccounts: MockAccount[] = [
  { id: "1", name: "Main Checking", bank: "Chase Bank", type: "checking", balance: 12450.32, currency: "USD", number: "****4521", connected: true, change: 2.5, color: "bg-chart-1" },
  { id: "2", name: "High Yield Savings", bank: "Marcus by Goldman Sachs", type: "savings", balance: 25000.00, currency: "USD", number: "****8832", connected: true, change: 0.5, interestRate: 4.5, color: "bg-chart-2" },
  { id: "3", name: "Investment Portfolio", bank: "Fidelity", type: "investment", balance: 45230.00, currency: "USD", number: "****2910", connected: true, change: 8.2, color: "bg-chart-3" },
  { id: "4", name: "Platinum Rewards", bank: "American Express", type: "credit", balance: -1250.00, currency: "USD", number: "****7542", connected: true, change: -3.5, limit: 15000, color: "bg-chart-4" },
  { id: "5", name: "Home Loan", bank: "Wells Fargo", type: "loan", balance: -185000.00, currency: "USD", number: "****3284", connected: true, change: -0.8, interestRate: 6.25, color: "bg-chart-5" },
  { id: "6", name: "Emergency Fund", bank: "Ally Bank", type: "savings", balance: 8000.00, currency: "USD", number: "****9182", connected: false, change: 0, interestRate: 4.0, color: "bg-muted" },
];

export async function getAccountsData() {
  const user = await getSessionUser();
  if (!user) {
    throw new Error("Unauthorized");
  }

  // Fallback to mock data if db is not connected
  if (!db || user.isMock) {
    const totalAssets = mockAccounts.filter(a => a.balance > 0).reduce((sum, a) => sum + a.balance, 0);
    const totalLiabilities = mockAccounts.filter(a => a.balance < 0).reduce((sum, a) => sum + Math.abs(a.balance), 0);
    const netWorth = totalAssets - totalLiabilities;

    return {
      accounts: mockAccounts,
      totalAssets,
      totalLiabilities,
      netWorth,
    };
  }

  try {
    const userId = user.id;

    // Fetch user accounts
    const dbAccounts = await db
      .select()
      .from(financialAccounts)
      .where(eq(financialAccounts.userId, userId));

    const finalAccounts = dbAccounts.length > 0
      ? dbAccounts.map(acc => ({
          id: acc.id,
          name: acc.name,
          bank: acc.bank,
          type: acc.type,
          balance: acc.balance,
          currency: acc.currency,
          number: acc.number,
          connected: acc.connected,
          change: 0.5, // static monthly change for newly created accounts
          interestRate: acc.interestRate || undefined,
          limit: acc.limit || undefined,
          color: acc.color || "bg-chart-1",
        }))
      : (user.isMock ? mockAccounts : []);

    const totalAssets = finalAccounts.filter(a => a.balance > 0).reduce((sum, a) => sum + a.balance, 0);
    const totalLiabilities = finalAccounts.filter(a => a.balance < 0).reduce((sum, a) => sum + Math.abs(a.balance), 0);
    const netWorth = totalAssets - totalLiabilities;

    return {
      accounts: finalAccounts,
      totalAssets,
      totalLiabilities,
      netWorth,
    };
  } catch (error) {
    console.error("Database error in getAccountsData:", error);
    const totalAssets = mockAccounts.filter(a => a.balance > 0).reduce((sum, a) => sum + a.balance, 0);
    const totalLiabilities = mockAccounts.filter(a => a.balance < 0).reduce((sum, a) => sum + Math.abs(a.balance), 0);
    return {
      accounts: mockAccounts,
      totalAssets,
      totalLiabilities,
      netWorth: totalAssets - totalLiabilities,
    };
  }
}

export interface CreateAccountData {
  name: string;
  bank: string;
  type: string; // checking, savings, investment, credit, loan
  balance: number;
  number?: string;
  interestRate?: number;
  limit?: number;
}

export async function createAccount(data: CreateAccountData) {
  const user = await getSessionUser();
  if (!user) {
    throw new Error("Unauthorized");
  }

  const accountId = crypto.randomUUID();
  const balance = data.type === "credit" || data.type === "loan" ? -Math.abs(data.balance) : Math.abs(data.balance);
  const formattedNumber = data.number ? `****${data.number.slice(-4)}` : `****${Math.floor(1000 + Math.random() * 9000)}`;

  if (!db || user.isMock) {
    const newAcc = {
      id: accountId,
      name: data.name,
      bank: data.bank,
      type: data.type,
      balance,
      currency: "USD",
      number: formattedNumber,
      connected: true,
      change: 0,
      interestRate: data.interestRate || undefined,
      limit: data.limit || undefined,
      color: `bg-chart-${(mockAccounts.length % 5) + 1}`,
    };
    mockAccounts.push(newAcc);
    return { success: true, account: newAcc };
  }

  try {
    await db.insert(financialAccounts).values({
      id: accountId,
      userId: user.id,
      name: data.name,
      bank: data.bank,
      type: data.type,
      balance,
      currency: "USD",
      number: formattedNumber,
      connected: true,
      interestRate: data.interestRate || null,
      limit: data.limit || null,
      color: `bg-chart-${(Math.floor(Math.random() * 5) + 1)}`,
    });

    return { success: true, id: accountId };
  } catch (error) {
    console.error("Database error in createAccount:", error);
    return { success: false, error: (error as Error).message };
  }
}

export async function syncAccount(id: string) {
  const user = await getSessionUser();
  if (!user) {
    throw new Error("Unauthorized");
  }

  if (!db || user.isMock) {
    const idx = mockAccounts.findIndex(a => a.id === id);
    if (idx > -1) {
      // Simulate sync: update balance by tiny random %
      const mult = 0.98 + Math.random() * 0.04; // +/- 2%
      mockAccounts[idx].balance = parseFloat((mockAccounts[idx].balance * mult).toFixed(2));
      mockAccounts[idx].change = parseFloat((mockAccounts[idx].change + (mult - 1) * 100).toFixed(2));
      mockAccounts[idx].connected = true;
    }
    return { success: true };
  }

  try {
    // Select the account
    const accList = await db
      .select()
      .from(financialAccounts)
      .where(and(eq(financialAccounts.id, id), eq(financialAccounts.userId, user.id)))
      .limit(1);

    if (accList.length === 0) {
      return { success: false, error: "Account not found" };
    }

    const acc = accList[0];
    const newBalance = parseFloat((acc.balance * (0.98 + Math.random() * 0.04)).toFixed(2));

    await db
      .update(financialAccounts)
      .set({
        balance: newBalance,
        connected: true,
        updatedAt: new Date(),
      })
      .where(and(eq(financialAccounts.id, id), eq(financialAccounts.userId, user.id)));

    return { success: true };
  } catch (error) {
    console.error("Database error in syncAccount:", error);
    return { success: false, error: (error as Error).message };
  }
}

export async function unlinkAccount(id: string) {
  const user = await getSessionUser();
  if (!user) {
    throw new Error("Unauthorized");
  }

  if (!db || user.isMock) {
    mockAccounts = mockAccounts.filter(a => a.id !== id);
    return { success: true };
  }

  try {
    await db
      .delete(financialAccounts)
      .where(and(eq(financialAccounts.id, id), eq(financialAccounts.userId, user.id)));
    return { success: true };
  } catch (error) {
    console.error("Database error in unlinkAccount:", error);
    return { success: false, error: (error as Error).message };
  }
}

export async function reconnectAccount(id: string) {
  const user = await getSessionUser();
  if (!user) {
    throw new Error("Unauthorized");
  }

  if (!db || user.isMock) {
    const idx = mockAccounts.findIndex(a => a.id === id);
    if (idx > -1) {
      mockAccounts[idx].connected = true;
    }
    return { success: true };
  }

  try {
    await db
      .update(financialAccounts)
      .set({
        connected: true,
        updatedAt: new Date(),
      })
      .where(and(eq(financialAccounts.id, id), eq(financialAccounts.userId, user.id)));
    return { success: true };
  } catch (error) {
    console.error("Database error in reconnectAccount:", error);
    return { success: false, error: (error as Error).message };
  }
}
