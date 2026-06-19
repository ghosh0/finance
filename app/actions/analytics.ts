"use server";

import { db } from "@/lib/db";
import { transactions, financialAccounts, budgets } from "@/lib/schema";
import { getSessionUser } from "@/lib/session";
import { eq, and, desc, sql, gte, lte } from "drizzle-orm";
import { startOfMonth, subMonths, format, endOfMonth } from "date-fns";

// Rich Mock data fallbacks
const mockIncomeVsExpense = [
  { month: "Jan", income: 5200, expense: 3100 },
  { month: "Feb", income: 5400, expense: 3400 },
  { month: "Mar", income: 5600, expense: 3200 },
  { month: "Apr", income: 5800, expense: 3600 },
  { month: "May", income: 5500, expense: 3500 },
  { month: "Jun", income: 6050, expense: 3840 },
];

const mockSavingsTrend = [
  { month: "Jan", saved: 2100 },
  { month: "Feb", saved: 2000 },
  { month: "Mar", saved: 2400 },
  { month: "Apr", saved: 2200 },
  { month: "May", saved: 2000 },
  { month: "Jun", saved: 2210 },
];

const mockTopTransactions = [
  { name: "Salary Deposit", amount: 5200, type: "income" },
  { name: "Freelance Payment", amount: 850, type: "income" },
  { name: "Rent Payment", amount: -1500, type: "expense" },
  { name: "Car Payment", amount: -450, type: "expense" },
  { name: "Grocery Shopping", amount: -320, type: "expense" },
];

const mockSpendingByCategory = [
  { category: "Food & Dining", amount: 850, percentage: 32, color: "bg-chart-1" },
  { category: "Transportation", amount: 420, percentage: 16, color: "bg-chart-2" },
  { category: "Entertainment", amount: 320, percentage: 12, color: "bg-chart-3" },
  { category: "Shopping", amount: 650, percentage: 24, color: "bg-chart-4" },
  { category: "Utilities", amount: 285, percentage: 11, color: "bg-chart-5" },
  { category: "Other", amount: 140, percentage: 5, color: "bg-muted-foreground" },
];

export async function getAnalyticsData() {
  const user = await getSessionUser();
  if (!user) {
    throw new Error("Unauthorized");
  }

  // Fallback to mock data if db is not connected
  if (!db || user.isMock) {
    return {
      incomeVsExpense: mockIncomeVsExpense,
      savingsTrend: mockSavingsTrend,
      topTransactions: mockTopTransactions,
      spendingByCategory: mockSpendingByCategory,
      healthScore: 75,
      healthRating: "Good",
      healthMessage: "You're doing well! Focus on reducing food expenses to improve your score.",
    };
  }

  try {
    const userId = user.id;

    // Fetch accounts to evaluate debt ratios
    const dbAccounts = await db
      .select()
      .from(financialAccounts)
      .where(eq(financialAccounts.userId, userId));

    const totalAssets = dbAccounts.filter(a => a.balance > 0).reduce((sum, a) => sum + a.balance, 0);
    const totalLiabilities = dbAccounts.filter(a => a.balance < 0).reduce((sum, a) => sum + Math.abs(a.balance), 0);

    // Fetch budgets
    const dbBudgets = await db
      .select()
      .from(budgets)
      .where(eq(budgets.userId, userId));

    // Fetch last 6 months transaction aggregations
    const now = new Date();
    const sixMonthsAgo = startOfMonth(subMonths(now, 5));

    const allTx = await db
      .select()
      .from(transactions)
      .where(and(eq(transactions.userId, userId), gte(transactions.date, sixMonthsAgo)))
      .orderBy(desc(transactions.date));

    // Group transactions by month
    const monthlyGroups: Record<string, { income: number; expense: number }> = {};
    for (let i = 5; i >= 0; i--) {
      const monthLabel = format(subMonths(now, i), "MMM");
      monthlyGroups[monthLabel] = { income: 0, expense: 0 };
    }

    allTx.forEach(tx => {
      const mLabel = format(tx.date, "MMM");
      if (monthlyGroups[mLabel] !== undefined) {
        if (tx.type === "income") {
          monthlyGroups[mLabel].income += tx.amount;
        } else {
          monthlyGroups[mLabel].expense += Math.abs(tx.amount);
        }
      }
    });

    const incomeVsExpense = Object.entries(monthlyGroups).map(([month, data]) => ({
      month,
      income: parseFloat(data.income.toFixed(2)),
      expense: parseFloat(data.expense.toFixed(2)),
    }));

    const savingsTrend = incomeVsExpense.map(g => ({
      month: g.month,
      saved: parseFloat(Math.max(0, g.income - g.expense).toFixed(2)),
    }));

    // Top transactions by absolute amount (excluding income if desired, or all)
    const sortedTx = [...allTx].sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount));
    const topTransactions = sortedTx.slice(0, 5).map(tx => ({
      name: tx.name,
      amount: tx.amount,
      type: tx.type,
    }));

    // Spending by category this month
    const currentMonthStart = startOfMonth(now);
    const currentMonthEnd = endOfMonth(now);
    const thisMonthExpenses = allTx.filter(
      tx => tx.type === "expense" && tx.date >= currentMonthStart && tx.date <= currentMonthEnd
    );

    const categorySums: Record<string, number> = {};
    let totalExpenseThisMonth = 0;

    thisMonthExpenses.forEach(tx => {
      categorySums[tx.category] = (categorySums[tx.category] || 0) + Math.abs(tx.amount);
      totalExpenseThisMonth += Math.abs(tx.amount);
    });

    const spendingByCategory = Object.entries(categorySums)
      .map(([category, amount], idx) => ({
        category,
        amount: parseFloat(amount.toFixed(2)),
        percentage: totalExpenseThisMonth > 0 ? Math.round((amount / totalExpenseThisMonth) * 100) : 0,
        color: `bg-chart-${(idx % 5) + 1}`,
      }))
      .sort((a, b) => b.amount - a.amount);

    // Calculate Financial Health Score (out of 100)
    // 1. Savings Rate component (weight: 50 points)
    //    Savings Rate = (Savings / Income) * 100. Let's look at this month.
    const latestMonthObj = incomeVsExpense[incomeVsExpense.length - 1];
    const latestIncome = latestMonthObj?.income || 0;
    const latestExpense = latestMonthObj?.expense || 0;
    const savingsRate = latestIncome > 0 ? ((latestIncome - latestExpense) / latestIncome) * 100 : 0;
    
    // 30% savings rate gives full 50 points, scaled down proportionally
    const savingsScore = Math.min(50, Math.max(0, (savingsRate / 30) * 50));

    // 2. Budget Compliance component (weight: 30 points)
    //    Look at current month budgets and check which ones were exceeded
    let exceededBudgetsCount = 0;
    dbBudgets.forEach(b => {
      const spent = thisMonthExpenses
        .filter(tx => tx.category.toLowerCase() === b.category.toLowerCase())
        .reduce((sum, tx) => sum + Math.abs(tx.amount), 0);
      if (spent > b.limitAmount) exceededBudgetsCount++;
    });
    
    const budgetScore = dbBudgets.length > 0
      ? Math.max(0, 30 - exceededBudgetsCount * 10) // subtract 10 points per exceeded budget
      : 25; // Default score if no budgets are set

    // 3. Debt-to-Asset ratio component (weight: 20 points)
    const debtRatio = totalAssets > 0 ? totalLiabilities / totalAssets : 0;
    let debtScore = 20;
    if (debtRatio > 1.5) debtScore = 0;
    else if (debtRatio > 0) debtScore = Math.round((1 - debtRatio / 1.5) * 20);

    const totalHealthScore = Math.round(savingsScore + budgetScore + debtScore);

    // Rating and Message
    let healthRating = "Fair";
    let healthMessage = "Focus on tracking budgets and scaling down credit usage.";

    if (totalHealthScore >= 80) {
      healthRating = "Excellent";
      healthMessage = "Your financial habits are outstanding! Continue growing your investments.";
    } else if (totalHealthScore >= 60) {
      healthRating = "Good";
      healthMessage = "You are doing well! Focus on reducing recurring category expenses to improve score.";
    } else if (totalHealthScore < 40) {
      healthRating = "Poor";
      healthMessage = "Alert: Your expenses are outpacing income. Let's talk with the AI to map out a budget.";
    }

    return {
      incomeVsExpense,
      savingsTrend,
      topTransactions,
      spendingByCategory,
      healthScore: totalHealthScore,
      healthRating,
      healthMessage,
    };
  } catch (error) {
    console.error("Database error in getAnalyticsData:", error);
    return {
      incomeVsExpense: mockIncomeVsExpense,
      savingsTrend: mockSavingsTrend,
      topTransactions: mockTopTransactions,
      spendingByCategory: mockSpendingByCategory,
      healthScore: 75,
      healthRating: "Good",
      healthMessage: "You're doing well! Focus on reducing food expenses to improve your score.",
    };
  }
}
