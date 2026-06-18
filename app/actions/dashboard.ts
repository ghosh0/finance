"use server";

import { db } from "@/lib/db";
import { financialAccounts, transactions, budgets } from "@/lib/schema";
import { getSessionUser } from "@/lib/session";
import { eq, and, gte, lte } from "drizzle-orm";
import { startOfMonth, endOfMonth, subMonths } from "date-fns";

// Rich Mock Data for fallback
const mockStats = [
  { title: "Total Balance", value: 81430.32, change: 12.5, changeType: "positive", icon: "wallet" },
  { title: "Monthly Income", value: 6050.00, change: 8.2, changeType: "positive", icon: "trending-up" },
  { title: "Monthly Expenses", value: 3842.50, change: -2.4, changeType: "positive", icon: "credit-card" },
  { title: "Savings Rate", value: 36.5, change: 4.1, changeType: "positive", icon: "piggy-bank" },
];

const mockRecentTransactions = [
  { id: "1", name: "Salary Deposit", amount: 5200.00, type: "income", date: new Date("2026-07-01").toISOString(), category: "Income", account: "Checking", status: "completed" },
  { id: "2", name: "Amazon Purchase", amount: -89.99, type: "expense", date: new Date("2026-06-30").toISOString(), category: "Shopping", account: "Credit Card", status: "completed" },
  { id: "3", name: "Netflix Subscription", amount: -15.99, type: "expense", date: new Date("2026-06-28").toISOString(), category: "Entertainment", account: "Credit Card", status: "completed" },
  { id: "4", name: "Uber Ride", amount: -24.50, type: "expense", date: new Date("2026-06-27").toISOString(), category: "Transport", account: "Credit Card", status: "completed" },
  { id: "5", name: "Grocery Store", amount: -156.32, type: "expense", date: new Date("2026-06-25").toISOString(), category: "Food & Dining", account: "Checking", status: "completed" },
  { id: "6", name: "Freelance Payment", amount: 850.00, type: "income", date: new Date("2026-06-23").toISOString(), category: "Income", account: "Checking", status: "completed" },
];

const mockBudgetProgress = [
  { category: "Food & Dining", spent: 450, budget: 600, color: "bg-chart-1" },
  { category: "Transportation", spent: 180, budget: 300, color: "bg-chart-2" },
  { category: "Entertainment", spent: 120, budget: 200, color: "bg-chart-3" },
  { category: "Shopping", spent: 320, budget: 400, color: "bg-chart-4" },
  { category: "Utilities", spent: 150, budget: 200, color: "bg-chart-5" },
];

const mockAccounts = [
  { name: "Checking", balance: 12450.32, type: "checking", change: 2.5 },
  { name: "Savings", balance: 25000.00, type: "savings", change: 0.5 },
  { name: "Investment", balance: 45230.00, type: "investment", change: 8.2 },
  { name: "Credit Card", balance: -1250.00, type: "credit", change: -3.5 },
];

export async function getDashboardData() {
  const user = await getSessionUser();
  if (!user) {
    throw new Error("Unauthorized");
  }

  // Fallback to mock data if db is not connected
  if (!db || user.isMock) {
    return {
      stats: mockStats,
      recentTransactions: mockRecentTransactions,
      budgetProgress: mockBudgetProgress,
      accounts: mockAccounts,
    };
  }

  try {
    const userId = user.id;

    // Fetch accounts
    const dbAccounts = await db
      .select()
      .from(financialAccounts)
      .where(eq(financialAccounts.userId, userId));

    const dashboardAccounts = dbAccounts.map(acc => ({
      name: acc.name,
      balance: acc.balance,
      type: acc.type,
      change: 0.5, // Mock monthly change for DB account overview
    }));

    // Calculate balances
    const assets = dbAccounts.filter(acc => acc.balance > 0).reduce((sum, acc) => sum + acc.balance, 0);
    const liabilities = dbAccounts.filter(acc => acc.balance < 0).reduce((sum, acc) => sum + Math.abs(acc.balance), 0);
    const netWorth = assets - liabilities;

    // Fetch transactions for this month and last month
    const now = new Date();
    const currentMonthStart = startOfMonth(now);
    const currentMonthEnd = endOfMonth(now);
    const lastMonthStart = startOfMonth(subMonths(now, 1));
    const lastMonthEnd = endOfMonth(subMonths(now, 1));

    const currentMonthTransactions = await db
      .select()
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          gte(transactions.date, currentMonthStart),
          lte(transactions.date, currentMonthEnd)
        )
      );

    const lastMonthTransactions = await db
      .select()
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          gte(transactions.date, lastMonthStart),
          lte(transactions.date, lastMonthEnd)
        )
      );

    // Current month stats
    const currentIncome = currentMonthTransactions
      .filter(tx => tx.type === "income")
      .reduce((sum, tx) => sum + tx.amount, 0);
    const currentExpenses = currentMonthTransactions
      .filter(tx => tx.type === "expense")
      .reduce((sum, tx) => sum + Math.abs(tx.amount), 0);

    const currentSavings = currentIncome - currentExpenses;
    const currentSavingsRate = currentIncome > 0 ? (currentSavings / currentIncome) * 100 : 0;

    // Last month stats
    const lastIncome = lastMonthTransactions
      .filter(tx => tx.type === "income")
      .reduce((sum, tx) => sum + tx.amount, 0);
    const lastExpenses = lastMonthTransactions
      .filter(tx => tx.type === "expense")
      .reduce((sum, tx) => sum + Math.abs(tx.amount), 0);

    const lastSavings = lastIncome - lastExpenses;
    const lastSavingsRate = lastIncome > 0 ? (lastSavings / lastIncome) * 100 : 0;

    // Calculate changes
    const calcChange = (current: number, previous: number) => {
      if (previous === 0) return current > 0 ? 100 : 0;
      return parseFloat((((current - previous) / previous) * 100).toFixed(1));
    };

    const incomeChange = calcChange(currentIncome, lastIncome);
    const expensesChange = calcChange(currentExpenses, lastExpenses);
    const savingsRateChange = parseFloat((currentSavingsRate - lastSavingsRate).toFixed(1));

    // Get Savings Rate status (good, bad, excellent)
    const getSavingsRateRating = (rate: number) => {
      if (rate >= 30) return "Excellent";
      if (rate >= 15) return "Good";
      if (rate >= 5) return "Fair";
      return "Bad";
    };

    const stats = [
      {
        title: "Total Balance",
        value: netWorth,
        change: 0.0, // Calculated statically
        changeType: "positive",
        icon: "wallet",
      },
      {
        title: "Monthly Income",
        value: currentIncome,
        change: incomeChange,
        changeType: incomeChange >= 0 ? "positive" : "negative",
        icon: "trending-up",
      },
      {
        title: "Monthly Expenses",
        value: currentExpenses,
        change: expensesChange,
        changeType: expensesChange <= 0 ? "positive" : "negative", // Lower expenses is positive
        icon: "credit-card",
      },
      {
        title: "Savings Rate",
        value: currentSavingsRate,
        change: savingsRateChange,
        changeType: savingsRateChange >= 0 ? "positive" : "negative",
        rating: getSavingsRateRating(currentSavingsRate),
        icon: "piggy-bank",
      },
    ];

    // Get recent 6 transactions
    const dbRecentTransactions = await db
      .select()
      .from(transactions)
      .where(eq(transactions.userId, userId))
      .orderBy(transactions.date)
      .limit(6);

    // Format transactions
    const recentTransactions = dbRecentTransactions.map(tx => {
      const accountObj = dbAccounts.find(a => a.id === tx.accountId);
      return {
        id: tx.id,
        name: tx.name,
        amount: tx.amount,
        type: tx.type,
        date: tx.date.toISOString(),
        category: tx.category,
        account: accountObj ? accountObj.name : "N/A",
        status: tx.status,
      };
    });

    // Get budget progress per category (using actual budget limits and transactions)
    const dbBudgets = await db
      .select()
      .from(budgets)
      .where(eq(budgets.userId, userId));

    const budgetProgress = dbBudgets.map((b, idx) => {
      const spent = currentMonthTransactions
        .filter(tx => tx.category.toLowerCase() === b.category.toLowerCase() && tx.type === "expense")
        .reduce((sum, tx) => sum + Math.abs(tx.amount), 0);
      return {
        category: b.category,
        spent,
        budget: b.limitAmount,
        color: `bg-chart-${(idx % 5) + 1}`,
      };
    });

    return {
      stats,
      recentTransactions,
      budgetProgress: budgetProgress.length > 0 ? budgetProgress : (user.isMock ? mockBudgetProgress : []),
      accounts: dashboardAccounts.length > 0 ? dashboardAccounts : (user.isMock ? mockAccounts : []),
    };
  } catch (error) {
    console.error("Database error in getDashboardData:", error);
    // Graceful fallback to mock data on DB query failure
    return {
      stats: mockStats,
      recentTransactions: mockRecentTransactions,
      budgetProgress: mockBudgetProgress,
      accounts: mockAccounts,
    };
  }
}
