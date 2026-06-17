"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  PiggyBank,
  Plus,
  TrendingUp,
  TrendingDown,
  AlertCircle,
  CheckCircle,
  MoreHorizontal,
  Loader2,
} from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { getBudgetsData, createOrUpdateBudget } from "@/app/actions/budgets"
import { toast } from "sonner"

const categories = [
  "Food & Dining",
  "Transportation",
  "Entertainment",
  "Shopping",
  "Utilities",
  "Health & Fitness",
  "Travel",
  "Education",
  "Subscriptions",
  "Other",
]

interface Budget {
  id: string
  category: string
  spent: number
  limit: number
  icon: string
  color: string
}

export default function BudgetsPage() {
  const [newCategory, setNewCategory] = useState("")
  const [newLimit, setNewLimit] = useState("")
  const [budgets, setBudgets] = useState<Budget[]>([])
  const [totalBudget, setTotalBudget] = useState(0)
  const [totalSpent, setTotalSpent] = useState(0)
  const [remaining, setRemaining] = useState(0)
  const [loading, setLoading] = useState(true)
  const [isCreating, setIsCreating] = useState(false)
  const [isDialogOpen, setIsDialogOpen] = useState(false)

  async function loadBudgets() {
    setLoading(true)
    try {
      const res = await getBudgetsData()
      setBudgets(res.budgets as Budget[])
      setTotalBudget(res.totalBudget)
      setTotalSpent(res.totalSpent)
      setRemaining(res.remaining)
    } catch (error) {
      console.error("Failed to load budgets:", error)
      toast.error("Error loading budgets data")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadBudgets()
  }, [])

  const handleCreateBudget = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newCategory || !newLimit) {
      toast.error("Please select a category and specify a limit")
      return
    }

    setIsCreating(true)
    try {
      const parsedLimit = parseFloat(newLimit)
      if (isNaN(parsedLimit) || parsedLimit <= 0) {
        toast.error("Please enter a valid limit amount")
        return
      }

      const res = await createOrUpdateBudget(newCategory, parsedLimit)
      if (res.success) {
        toast.success("Budget updated successfully!")
        setIsDialogOpen(false)
        setNewCategory("")
        setNewLimit("")
        loadBudgets()
      } else {
        toast.error(res.error || "Failed to update budget")
      }
    } catch (error) {
      console.error("Error creating budget:", error)
      toast.error("An error occurred while creating the budget")
    } finally {
      setIsCreating(false)
    }
  }

  const getBudgetStatus = (spent: number, limit: number) => {
    if (limit <= 0) return { status: "healthy", icon: CheckCircle, color: "text-success" }
    const percentage = (spent / limit) * 100
    if (percentage >= 100) return { status: "exceeded", icon: AlertCircle, color: "text-destructive" }
    if (percentage >= 80) return { status: "warning", icon: TrendingUp, color: "text-warning" }
    return { status: "healthy", icon: CheckCircle, color: "text-success" }
  }

  const handleEditBudgetClick = (budget: Budget) => {
    setNewCategory(budget.category)
    setNewLimit(budget.limit.toString())
    setIsDialogOpen(true)
  }

  if (loading && budgets.length === 0) {
    return (
      <div className="flex h-[80vh] items-center justify-center">
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Loading budgets...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Budgets</h1>
          <p className="text-muted-foreground">Manage your monthly budgets and track spending</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Create Budget
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Create / Edit Budget</DialogTitle>
              <DialogDescription>
                Set or adjust the spending limit for a category.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreateBudget}>
              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="category" className="text-right">Category</Label>
                  <Select value={newCategory} onValueChange={setNewCategory}>
                    <SelectTrigger className="col-span-3">
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((cat) => (
                        <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="limit" className="text-right">Limit</Label>
                  <Input
                    id="limit"
                    type="number"
                    step="0.01"
                    placeholder="500.00"
                    value={newLimit}
                    onChange={(e) => setNewLimit(e.target.value)}
                    className="col-span-3"
                    required
                  />
                </div>
              </div>
              <DialogFooter>
                <Button type="submit" disabled={isCreating}>
                  {isCreating ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    "Save Budget"
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Overview Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="relative">
          {loading && <div className="absolute top-2 right-2"><Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /></div>}
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Budget</CardTitle>
            <PiggyBank className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${totalBudget.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
            <p className="text-xs text-muted-foreground">Monthly allocation</p>
          </CardContent>
        </Card>
        <Card className="relative">
          {loading && <div className="absolute top-2 right-2"><Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /></div>}
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Spent</CardTitle>
            <TrendingDown className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${totalSpent.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
            <p className="text-xs text-muted-foreground">
              {totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0}% of budget used
            </p>
          </CardContent>
        </Card>
        <Card className="relative">
          {loading && <div className="absolute top-2 right-2"><Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /></div>}
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Remaining</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${remaining.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
            <p className="text-xs text-muted-foreground">Available to spend</p>
          </CardContent>
        </Card>
      </div>

      {/* Progress Overview */}
      <Card className="relative">
        {loading && <div className="absolute top-2 right-2"><Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /></div>}
        <CardHeader>
          <CardTitle>Monthly Progress</CardTitle>
          <CardDescription>Your overall budget utilization</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>${totalSpent.toLocaleString(undefined, { minimumFractionDigits: 2 })} spent</span>
              <span>${totalBudget.toLocaleString(undefined, { minimumFractionDigits: 2 })} total</span>
            </div>
            <Progress value={totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0} className="h-3" />
          </div>
        </CardContent>
      </Card>

      {/* Budget Categories Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {budgets.map((budget) => {
          const percentage = budget.limit > 0 ? (budget.spent / budget.limit) * 100 : 0
          const remainingAmount = budget.limit - budget.spent
          const { status, icon: StatusIcon, color } = getBudgetStatus(budget.spent, budget.limit)

          return (
            <Card key={budget.id} className="relative">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">{budget.icon}</span>
                    <CardTitle className="text-base">{budget.category}</CardTitle>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => handleEditBudgetClick(budget)} className="cursor-pointer">
                        Edit Budget
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">
                    ${budget.spent.toLocaleString(undefined, { minimumFractionDigits: 2 })} / ${budget.limit.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </span>
                  <div className="flex items-center gap-1">
                    <StatusIcon className={`h-4 w-4 ${color}`} />
                    <Badge variant={status === "exceeded" ? "destructive" : status === "warning" ? "default" : "secondary"}>
                      {status === "exceeded" ? "Over" : status === "warning" ? "Warning" : "On Track"}
                    </Badge>
                  </div>
                </div>
                <Progress value={Math.min(percentage, 100)} className="h-2" />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{percentage.toFixed(0)}% used</span>
                  <span>${remainingAmount > 0 ? remainingAmount.toLocaleString(undefined, { minimumFractionDigits: 2 }) : 0} remaining</span>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
