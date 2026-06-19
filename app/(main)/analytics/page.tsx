"use client"

import React, { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Progress } from "@/components/ui/progress"
import {
  ArrowUpRight,
  ArrowDownRight,
  TrendingUp,
  TrendingDown,
  Calendar,
  Download,
  BarChart3,
  PieChart,
  Loader2,
} from "lucide-react"
import { getAnalyticsData } from "@/app/actions/analytics"

interface SpendingCategory {
  category: string
  amount: number
  percentage: number
  color: string
}

interface IncomeExpense {
  month: string
  income: number
  expense: number
}

interface SavingsTrend {
  month: string
  saved: number
}

interface TopTransaction {
  name: string
  amount: number
  type: string
}

interface AnalyticsData {
  incomeVsExpense: IncomeExpense[]
  savingsTrend: SavingsTrend[]
  topTransactions: TopTransaction[]
  spendingByCategory: SpendingCategory[]
  healthScore: number
  healthRating: string
  healthMessage: string
}

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      try {
        const result = await getAnalyticsData()
        setData(result)
      } catch (err) {
        console.error("Failed to load analytics:", err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!data) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-muted-foreground">Failed to load analytics data.</p>
      </div>
    )
  }

  const { incomeVsExpense, savingsTrend, topTransactions, spendingByCategory, healthScore, healthRating, healthMessage } = data

  // Compute monthly stats from the latest month's data
  const latestMonth = incomeVsExpense[incomeVsExpense.length - 1]
  const previousMonth = incomeVsExpense.length >= 2 ? incomeVsExpense[incomeVsExpense.length - 2] : null
  const totalIncome = latestMonth?.income || 0
  const totalExpenses = latestMonth?.expense || 0
  const netSavings = totalIncome - totalExpenses
  const savingsRate = totalIncome > 0 ? parseFloat(((netSavings / totalIncome) * 100).toFixed(1)) : 0
  const previousMonthChange = previousMonth && previousMonth.income > 0
    ? parseFloat((((netSavings - (previousMonth.income - previousMonth.expense)) / Math.abs(previousMonth.income - previousMonth.expense || 1)) * 100).toFixed(1))
    : 0

  const hasData = incomeVsExpense.some(m => m.income > 0 || m.expense > 0)

  // Health score ring
  const circumference = 2 * Math.PI * 70 // ~440
  const strokeDashoffset = circumference - (healthScore / 100) * circumference

  const ratingBadge = healthScore >= 80 ? "Excellent" : healthScore >= 60 ? "Good" : healthScore >= 40 ? "Fair" : "Poor"

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Analytics</h1>
          <p className="text-muted-foreground">Insights and reports on your financial health</p>
        </div>
        <div className="flex items-center gap-2">
          <Select defaultValue="this-month">
            <SelectTrigger className="w-[180px]">
              <Calendar className="mr-2 h-4 w-4" />
              <SelectValue placeholder="Select period" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="this-month">This Month</SelectItem>
              <SelectItem value="last-3-months">Last 3 Months</SelectItem>
              <SelectItem value="last-6-months">Last 6 Months</SelectItem>
              <SelectItem value="this-year">This Year</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline">
            <Download className="mr-2 h-4 w-4" />
            Export Report
          </Button>
        </div>
      </div>

      {!hasData ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <BarChart3 className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold">No analytics data yet</h3>
            <p className="text-sm text-muted-foreground text-center max-w-sm mt-1">
              Start adding transactions to see spending insights, savings trends, and your financial health score.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Summary Stats */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Income</CardTitle>
                <TrendingUp className="h-4 w-4 text-success" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">${totalIncome.toLocaleString()}</div>
                <p className="text-xs text-muted-foreground">This month</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Expenses</CardTitle>
                <TrendingDown className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">${totalExpenses.toLocaleString()}</div>
                <p className="text-xs text-muted-foreground">This month</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Net Savings</CardTitle>
                <TrendingUp className="h-4 w-4 text-success" />
              </CardHeader>
              <CardContent>
                <div className={`text-2xl font-bold ${netSavings >= 0 ? "text-success" : "text-destructive"}`}>${netSavings.toLocaleString()}</div>
                {previousMonth && (
                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                    {previousMonthChange >= 0 ? (
                      <><ArrowUpRight className="h-3 w-3 text-success" /><span className="text-success">+{previousMonthChange}%</span></>
                    ) : (
                      <><ArrowDownRight className="h-3 w-3 text-destructive" /><span className="text-destructive">{previousMonthChange}%</span></>
                    )}
                    {" "}from last month
                  </p>
                )}
              </CardContent>
            </Card>
            <Card className="bg-gradient-to-br from-primary/20 to-primary/5">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Savings Rate</CardTitle>
                <Badge className="bg-primary text-primary-foreground">{ratingBadge}</Badge>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{savingsRate}%</div>
                <Progress value={savingsRate} className="h-2 mt-2" />
              </CardContent>
            </Card>
          </div>

          <Tabs defaultValue="overview" className="space-y-4">
            <TabsList>
              <TabsTrigger value="overview">
                <BarChart3 className="mr-2 h-4 w-4" />
                Overview
              </TabsTrigger>
              <TabsTrigger value="spending">
                <PieChart className="mr-2 h-4 w-4" />
                Spending Breakdown
              </TabsTrigger>
              <TabsTrigger value="trends">
                <TrendingUp className="mr-2 h-4 w-4" />
                Trends
              </TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                {/* Income vs Expenses Chart */}
                <Card>
                  <CardHeader>
                    <CardTitle>Income vs Expenses</CardTitle>
                    <CardDescription>Monthly comparison for the last 6 months</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {incomeVsExpense.map((d) => (
                        <div key={d.month} className="space-y-2">
                          <div className="flex items-center justify-between text-sm">
                            <span className="font-medium">{d.month}</span>
                            <span className="text-muted-foreground">
                              ${d.income.toLocaleString()} / ${d.expense.toLocaleString()}
                            </span>
                          </div>
                          <div className="flex gap-1 h-2">
                            <div
                              className="bg-success rounded-full"
                              style={{ width: `${d.income > 0 ? (d.income / (d.income + d.expense || 1)) * 100 : 50}%` }}
                            />
                            <div
                              className="bg-muted rounded-full"
                              style={{ width: `${d.expense > 0 ? (d.expense / (d.income + d.expense || 1)) * 100 : 50}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {/* Savings Trend */}
                <Card>
                  <CardHeader>
                    <CardTitle>Savings Trend</CardTitle>
                    <CardDescription>Monthly savings over 6 months</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {savingsTrend.map((d) => {
                        const maxSaved = Math.max(...savingsTrend.map(s => s.saved), 1)
                        return (
                          <div key={d.month} className="space-y-2">
                            <div className="flex items-center justify-between text-sm">
                              <span className="font-medium">{d.month}</span>
                              <span className="text-success font-medium">${d.saved.toLocaleString()}</span>
                            </div>
                            <Progress value={(d.saved / maxSaved) * 100} className="h-2" />
                          </div>
                        )
                      })}
                    </div>
                  </CardContent>
                </Card>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {/* Top Transactions */}
                <Card>
                  <CardHeader>
                    <CardTitle>Top Transactions</CardTitle>
                    <CardDescription>Largest transactions this period</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {topTransactions.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-4">No transactions yet.</p>
                    ) : (
                      <div className="space-y-3">
                        {topTransactions.map((tx, index) => (
                          <div key={index} className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <span className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${
                                tx.type === "income" ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"
                              }`}>
                                {index + 1}
                              </span>
                              <span className="text-sm">{tx.name}</span>
                            </div>
                            <span className={`text-sm font-medium ${
                              tx.type === "income" ? "text-success" : ""
                            }`}>
                              {tx.type === "income" ? "+" : ""}${Math.abs(tx.amount).toLocaleString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Financial Health Score */}
                <Card>
                  <CardHeader>
                    <CardTitle>Financial Health Score</CardTitle>
                    <CardDescription>Based on your spending habits and savings</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-col items-center justify-center py-6">
                      <div className="relative w-40 h-40">
                        <svg className="w-full h-full transform -rotate-90">
                          <circle
                            cx="80"
                            cy="80"
                            r="70"
                            stroke="currentColor"
                            strokeWidth="12"
                            fill="transparent"
                            className="text-muted"
                          />
                          <circle
                            cx="80"
                            cy="80"
                            r="70"
                            stroke="currentColor"
                            strokeWidth="12"
                            fill="transparent"
                            strokeDasharray={circumference}
                            strokeDashoffset={strokeDashoffset}
                            className="text-primary"
                          />
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center">
                          <span className="text-4xl font-bold">{healthScore}</span>
                          <span className="text-sm text-muted-foreground">{healthRating}</span>
                        </div>
                      </div>
                      <p className="text-sm text-muted-foreground text-center mt-4">
                        {healthMessage}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="spending" className="space-y-4">
              {spendingByCategory.length === 0 ? (
                <Card>
                  <CardContent className="flex flex-col items-center justify-center py-16">
                    <PieChart className="h-12 w-12 text-muted-foreground mb-4" />
                    <h3 className="text-lg font-semibold">No spending data</h3>
                    <p className="text-sm text-muted-foreground text-center max-w-sm mt-1">
                      Add expense transactions to see your spending breakdown by category.
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <>
                  <div className="grid gap-4 md:grid-cols-2">
                    <Card>
                      <CardHeader>
                        <CardTitle>Spending by Category</CardTitle>
                        <CardDescription>Where your money goes</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-4">
                          {spendingByCategory.map((cat) => (
                            <div key={cat.category} className="space-y-2">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <div className={`h-3 w-3 rounded ${cat.color}`} />
                                  <span className="text-sm">{cat.category}</span>
                                </div>
                                <span className="text-sm font-medium">${cat.amount.toLocaleString()}</span>
                              </div>
                              <Progress value={cat.percentage} className="h-2" />
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader>
                        <CardTitle>Category Distribution</CardTitle>
                        <CardDescription>Visual breakdown of spending</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="flex items-center justify-center py-8">
                          <div className="relative w-48 h-48">
                            {spendingByCategory.reduce((acc, cat, index) => {
                              const startAngle = acc.angle
                              const endAngle = startAngle + (cat.percentage / 100) * 360
                              acc.angle = endAngle
                              acc.elements.push(
                                <div
                                  key={cat.category}
                                  className="absolute inset-0"
                                  style={{
                                    background: `conic-gradient(from ${startAngle}deg, currentColor ${cat.percentage}%, transparent 0)`,
                                    color: `var(--chart-${(index % 5) + 1})`,
                                  }}
                                />
                              )
                              return acc
                            }, { angle: 0, elements: [] as React.JSX.Element[] }).elements}
                            <div className="absolute inset-8 bg-card rounded-full" />
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2 mt-4">
                          {spendingByCategory.slice(0, 4).map((cat) => (
                            <div key={cat.category} className="flex items-center gap-2">
                              <div className={`h-3 w-3 rounded ${cat.color}`} />
                              <span className="text-xs text-muted-foreground">{cat.category}</span>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Detailed Breakdown Table */}
                  <Card>
                    <CardHeader>
                      <CardTitle>Detailed Spending Breakdown</CardTitle>
                      <CardDescription>All categories with amounts and percentages</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="rounded-md border">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b">
                              <th className="text-left p-4 font-medium">Category</th>
                              <th className="text-right p-4 font-medium">Amount</th>
                              <th className="text-right p-4 font-medium">Percentage</th>
                            </tr>
                          </thead>
                          <tbody>
                            {spendingByCategory.map((cat) => (
                              <tr key={cat.category} className="border-b last:border-0">
                                <td className="p-4">
                                  <div className="flex items-center gap-2">
                                    <div className={`h-3 w-3 rounded ${cat.color}`} />
                                    <span className="font-medium">{cat.category}</span>
                                  </div>
                                </td>
                                <td className="p-4 text-right font-medium">${cat.amount.toLocaleString()}</td>
                                <td className="p-4 text-right text-muted-foreground">{cat.percentage}%</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </CardContent>
                  </Card>
                </>
              )}
            </TabsContent>

            <TabsContent value="trends" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>6-Month Financial Summary</CardTitle>
                  <CardDescription>Your financial journey over the past 6 months</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-4 md:grid-cols-3">
                    {incomeVsExpense.map((d) => {
                      const savings = d.income - d.expense
                      const rate = d.income > 0 ? ((savings / d.income) * 100).toFixed(0) : "0"
                      return (
                        <Card key={d.month} className="border">
                          <CardHeader className="pb-2">
                            <CardTitle className="text-lg">{d.month}</CardTitle>
                          </CardHeader>
                          <CardContent className="space-y-2">
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Income</span>
                              <span className="font-medium text-success">${d.income.toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Expenses</span>
                              <span className="font-medium text-destructive">${d.expense.toLocaleString()}</span>
                            </div>
                            <Separator className="my-2" />
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Saved</span>
                              <span className={`font-bold ${savings >= 0 ? "text-success" : "text-destructive"}`}>${savings.toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between text-xs">
                              <span className="text-muted-foreground">Rate</span>
                              <span className="font-medium">{rate}%</span>
                            </div>
                          </CardContent>
                        </Card>
                      )
                    })}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  )
}

function Separator({ className }: { className?: string }) {
  return <div className={`h-px bg-border ${className || ""}`} />
}
