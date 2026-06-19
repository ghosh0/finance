"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { getDashboardData } from "@/app/actions/dashboard"
import { authClient } from "@/lib/auth-client"
import {
  ArrowUpRight,
  ArrowDownRight,
  Wallet,
  TrendingUp,
  CreditCard,
  PiggyBank,
  ArrowLeftRight,
  Plus,
  Loader2,
} from "lucide-react"

const iconMap = {
  "wallet": Wallet,
  "trending-up": TrendingUp,
  "credit-card": CreditCard,
  "piggy-bank": PiggyBank,
}

type DashboardData = {
  stats: Array<{
    title: string
    value: number
    change: number
    changeType: string
    icon: string
  }>
  recentTransactions: Array<{
    id: string
    name: string
    amount: number
    type: string
    date: string
    category: string
    account: string
    status: string
  }>
  budgetProgress: Array<{
    category: string
    spent: number
    budget: number
    color: string
  }>
  accounts: Array<{
    name: string
    balance: number
    type: string
    change: number
  }>
}

export default function DashboardPage() {
  const { data: session } = authClient.useSession()
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadDashboard() {
      try {
        const res = await getDashboardData()
        setData(res as DashboardData)
      } catch (err) {
        console.error("Failed to load dashboard:", err)
      } finally {
        setLoading(false)
      }
    }
    loadDashboard()
  }, [])

  const firstName = session?.user?.name ? session.user.name.split(" ")[0] : "there"

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(amount)
  }

  if (loading) {
    return (
      <div className="flex h-[80vh] items-center justify-center">
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Loading your dashboard...</p>
        </div>
      </div>
    )
  }

  const stats = data?.stats || []
  const recentTransactions = data?.recentTransactions || []
  const budgetProgress = data?.budgetProgress || []
  const accounts = data?.accounts || []

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground">Welcome back, {firstName}! Here&apos;s your financial overview.</p>
        </div>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Add Transaction
        </Button>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => {
          const IconComponent = iconMap[stat.icon as keyof typeof iconMap] || Wallet
          const displayValue = formatCurrency(stat.value)
          const displayChange = `${stat.change >= 0 ? "+" : ""}${stat.change}%`
          
          return (
            <Card key={stat.title}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
                <IconComponent className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{displayValue}</div>
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  {stat.changeType === "positive" ? (
                    <ArrowUpRight className="h-3 w-3 text-success" />
                  ) : (
                    <ArrowDownRight className="h-3 w-3 text-destructive" />
                  )}
                  <span className={stat.changeType === "positive" ? "text-success" : "text-destructive"}>
                    {displayChange}
                  </span>
                  {" "}from last month
                </p>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7">
        {/* Recent Transactions */}
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Recent Transactions</CardTitle>
            <CardDescription>Your latest financial activities</CardDescription>
          </CardHeader>
          <CardContent>
            {recentTransactions.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">No recent transactions found.</p>
            ) : (
              <div className="space-y-4">
                {recentTransactions.map((transaction) => (
                  <div key={transaction.id} className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`flex h-9 w-9 items-center justify-center rounded-full ${
                        transaction.type === "income" ? "bg-success/10" : "bg-muted"
                      }`}>
                        <ArrowLeftRight className={`h-4 w-4 ${
                          transaction.type === "income" ? "text-success" : "text-muted-foreground"
                        }`} />
                      </div>
                      <div>
                        <p className="text-sm font-medium leading-none">{transaction.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {transaction.category} • {new Date(transaction.date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={`text-sm font-medium ${
                        transaction.type === "income" ? "text-success" : "text-foreground"
                      }`}>
                        {transaction.type === "income" ? "+" : ""}{formatCurrency(transaction.amount)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Budget Progress */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Budget Overview</CardTitle>
            <CardDescription>Your spending by category this month</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {budgetProgress.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">No budgets configured.</p>
            ) : (
              budgetProgress.map((budget) => {
                const percentage = budget.budget > 0 ? (budget.spent / budget.budget) * 100 : 0
                return (
                  <div key={budget.category} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium">{budget.category}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatCurrency(budget.spent)} / {formatCurrency(budget.budget)}
                      </p>
                    </div>
                    <Progress value={percentage} className="h-2" />
                  </div>
                )
              })
            )}
          </CardContent>
        </Card>
      </div>

      {/* Accounts Grid */}
      <Card>
        <CardHeader>
          <CardTitle>Your Accounts</CardTitle>
          <CardDescription>Overview of all your connected accounts</CardDescription>
        </CardHeader>
        <CardContent>
          {accounts.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">No accounts connected yet.</p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {accounts.map((account) => (
                <Card key={account.name} className="border">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium">{account.name}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {account.balance < 0 ? "-" : ""}{formatCurrency(Math.abs(account.balance))}
                    </div>
                    <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                      {account.change > 0 ? (
                        <ArrowUpRight className="h-3 w-3 text-success" />
                      ) : (
                        <ArrowDownRight className="h-3 w-3 text-destructive" />
                      )}
                      <span className={account.change > 0 ? "text-success" : "text-destructive"}>
                        {Math.abs(account.change)}%
                      </span>
                      this month
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
