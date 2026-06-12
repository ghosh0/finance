"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Wallet,
  CreditCard,
  PiggyBank,
  Building2,
  Plus,
  MoreHorizontal,
  ArrowUpRight,
  ArrowDownRight,
  Link as LinkIcon,
  Unlink,
  RefreshCw,
  Eye,
  EyeOff,
  Loader2,
} from "lucide-react"
import { useState, useEffect } from "react"
import { getAccountsData, createAccount, syncAccount, unlinkAccount, reconnectAccount } from "@/app/actions/accounts"
import { toast } from "sonner"

interface Account {
  id: string
  name: string
  bank: string
  type: string
  balance: number
  currency: string
  number: string
  connected: boolean
  change: number
  interestRate?: number
  limit?: number
  color: string
}

const getAccountIcon = (type: string) => {
  switch (type) {
    case "checking":
      return <Wallet className="h-5 w-5" />
    case "savings":
      return <PiggyBank className="h-5 w-5" />
    case "investment":
      return <Building2 className="h-5 w-5" />
    case "credit":
      return <CreditCard className="h-5 w-5" />
    case "loan":
      return <Building2 className="h-5 w-5" />
    default:
      return <Wallet className="h-5 w-5" />
  }
}

const getTypeLabel = (type: string) => {
  switch (type) {
    case "checking":
      return "Checking Account"
    case "savings":
      return "Savings Account"
    case "investment":
      return "Investment Account"
    case "credit":
      return "Credit Card"
    case "loan":
      return "Loan Account"
    default:
      return "Account"
  }
}

export default function AccountsPage() {
  const [showBalances, setShowBalances] = useState(true)
  const [accounts, setAccounts] = useState<Account[]>([])
  const [totalAssets, setTotalAssets] = useState(0)
  const [totalLiabilities, setTotalLiabilities] = useState(0)
  const [netWorth, setNetWorth] = useState(0)
  const [loading, setLoading] = useState(true)
  const [isCreating, setIsCreating] = useState(false)
  const [isDialogOpen, setIsDialogOpen] = useState(false)

  // Form states for new account
  const [name, setName] = useState("")
  const [bank, setBank] = useState("")
  const [type, setType] = useState("checking")
  const [balance, setBalance] = useState("")
  const [number, setNumber] = useState("")
  const [interestRate, setInterestRate] = useState("")
  const [limit, setLimit] = useState("")

  async function loadAccounts() {
    setLoading(true)
    try {
      const res = await getAccountsData()
      setAccounts(res.accounts as Account[])
      setTotalAssets(res.totalAssets)
      setTotalLiabilities(res.totalLiabilities)
      setNetWorth(res.netWorth)
    } catch (error) {
      console.error("Failed to load accounts:", error)
      toast.error("Error fetching accounts data")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAccounts()
  }, [])

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name || !bank || !type || !balance) {
      toast.error("Please fill in all required fields")
      return
    }

    setIsCreating(true)
    try {
      const parsedBalance = parseFloat(balance)
      const parsedInterest = interestRate ? parseFloat(interestRate) : undefined
      const parsedLimit = limit ? parseFloat(limit) : undefined

      if (isNaN(parsedBalance)) {
        toast.error("Please enter a valid balance")
        return
      }

      const res = await createAccount({
        name,
        bank,
        type,
        balance: parsedBalance,
        number: number || undefined,
        interestRate: parsedInterest,
        limit: parsedLimit,
      })

      if (res.success) {
        toast.success("Account connected successfully!")
        setIsDialogOpen(false)
        // Reset form
        setName("")
        setBank("")
        setType("checking")
        setBalance("")
        setNumber("")
        setInterestRate("")
        setLimit("")
        // Refresh
        loadAccounts()
      } else {
        toast.error(res.error || "Failed to link account")
      }
    } catch (error) {
      console.error("Error creating account:", error)
      toast.error("An error occurred while linking the account")
    } finally {
      setIsCreating(false)
    }
  }

  const handleSync = async (id: string) => {
    toast.promise(syncAccount(id), {
      loading: "Syncing account data...",
      success: () => {
        loadAccounts()
        return "Account synced successfully!"
      },
      error: "Failed to sync account",
    })
  }

  const handleUnlink = async (id: string) => {
    toast.promise(unlinkAccount(id), {
      loading: "Unlinking account...",
      success: () => {
        loadAccounts()
        return "Account unlinked."
      },
      error: "Failed to unlink account",
    })
  }

  const handleReconnect = async (id: string) => {
    toast.promise(reconnectAccount(id), {
      loading: "Reconnecting account...",
      success: () => {
        loadAccounts()
        return "Account reconnected successfully!"
      },
      error: "Failed to reconnect account",
    })
  }

  if (loading && accounts.length === 0) {
    return (
      <div className="flex h-[80vh] items-center justify-center">
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Loading accounts...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Accounts</h1>
          <p className="text-muted-foreground">Connect and manage all your financial accounts</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => setShowBalances(!showBalances)}
          >
            {showBalances ? <EyeOff className="mr-2 h-4 w-4" /> : <Eye className="mr-2 h-4 w-4" />}
            {showBalances ? "Hide" : "Show"} Balances
          </Button>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Link Account
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
              <DialogHeader>
                <DialogTitle>Link New Account</DialogTitle>
                <DialogDescription>
                  Connect your bank or financial institution to sync transactions automatically.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreateAccount}>
                <div className="grid gap-4 py-4">
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="bank" className="text-right">Bank / Institution</Label>
                    <Input
                      id="bank"
                      placeholder="Chase Bank, Wells Fargo..."
                      className="col-span-3"
                      value={bank}
                      onChange={(e) => setBank(e.target.value)}
                      required
                    />
                  </div>
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="name" className="text-right">Nickname</Label>
                    <Input
                      id="name"
                      placeholder="Primary Checking, Travel Card..."
                      className="col-span-3"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="type" className="text-right">Type</Label>
                    <Select value={type} onValueChange={setType}>
                      <SelectTrigger className="col-span-3">
                        <SelectValue placeholder="Account type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="checking">Checking</SelectItem>
                        <SelectItem value="savings">Savings</SelectItem>
                        <SelectItem value="credit">Credit Card</SelectItem>
                        <SelectItem value="investment">Investment</SelectItem>
                        <SelectItem value="loan">Loan</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="balance" className="text-right">Initial Balance</Label>
                    <Input
                      id="balance"
                      type="number"
                      step="0.01"
                      placeholder="0.00"
                      className="col-span-3"
                      value={balance}
                      onChange={(e) => setBalance(e.target.value)}
                      required
                    />
                  </div>
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="number" className="text-right">Account No. (Last 4)</Label>
                    <Input
                      id="number"
                      placeholder="1234"
                      maxLength={4}
                      className="col-span-3"
                      value={number}
                      onChange={(e) => setNumber(e.target.value)}
                    />
                  </div>
                  {(type === "savings" || type === "loan") && (
                    <div className="grid grid-cols-4 items-center gap-4">
                      <Label htmlFor="interestRate" className="text-right">
                        {type === "savings" ? "APY (%)" : "Interest Rate (%)"}
                      </Label>
                      <Input
                        id="interestRate"
                        type="number"
                        step="0.01"
                        placeholder="4.5"
                        className="col-span-3"
                        value={interestRate}
                        onChange={(e) => setInterestRate(e.target.value)}
                      />
                    </div>
                  )}
                  {type === "credit" && (
                    <div className="grid grid-cols-4 items-center gap-4">
                      <Label htmlFor="limit" className="text-right">Credit Limit</Label>
                      <Input
                        id="limit"
                        type="number"
                        placeholder="10000"
                        className="col-span-3"
                        value={limit}
                        onChange={(e) => setLimit(e.target.value)}
                      />
                    </div>
                  )}
                </div>
                <DialogFooter>
                  <Button type="submit" disabled={isCreating}>
                    {isCreating ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Connecting...
                      </>
                    ) : (
                      <>
                        <LinkIcon className="mr-2 h-4 w-4" />
                        Connect
                      </>
                    )}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Net Worth Summary */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="bg-gradient-to-br from-chart-1/20 to-chart-1/5 relative">
          {loading && <div className="absolute top-2 right-2"><Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /></div>}
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Net Worth</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">
              {showBalances ? `$${netWorth.toLocaleString(undefined, { minimumFractionDigits: 2 })}` : "••••••••"}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Total financial position</p>
          </CardContent>
        </Card>
        <Card className="relative">
          {loading && <div className="absolute top-2 right-2"><Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /></div>}
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Assets</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-success">
              {showBalances ? `$${totalAssets.toLocaleString(undefined, { minimumFractionDigits: 2 })}` : "••••••••"}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {accounts.filter((a) => a.balance > 0).length} accounts
            </p>
          </CardContent>
        </Card>
        <Card className="relative">
          {loading && <div className="absolute top-2 right-2"><Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /></div>}
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Liabilities</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">
              {showBalances ? `$${totalLiabilities.toLocaleString(undefined, { minimumFractionDigits: 2 })}` : "••••••••"}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {accounts.filter((a) => a.balance < 0).length} accounts
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Accounts Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {accounts.map((account) => {
          const formattedBalance = account.balance < 0
            ? `-$${Math.abs(account.balance).toLocaleString(undefined, { minimumFractionDigits: 2 })}`
            : `$${account.balance.toLocaleString(undefined, { minimumFractionDigits: 2 })}`

          return (
            <Card key={account.id} className={`relative ${!account.connected ? "opacity-60" : ""}`}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${account.color}`}>
                      {getAccountIcon(account.type)}
                    </div>
                    <div>
                      <CardTitle className="text-base">{account.name}</CardTitle>
                      <CardDescription className="text-xs">{account.bank}</CardDescription>
                    </div>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => handleSync(account.id)} className="cursor-pointer">
                        <RefreshCw className="mr-2 h-4 w-4" />
                        Sync
                      </DropdownMenuItem>
                      {account.connected ? (
                        <DropdownMenuItem onClick={() => handleUnlink(account.id)} className="text-destructive cursor-pointer">
                          <Unlink className="mr-2 h-4 w-4" />
                          Unlink
                        </DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem onClick={() => handleReconnect(account.id)} className="cursor-pointer">
                          <LinkIcon className="mr-2 h-4 w-4" />
                          Reconnect
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between">
                  <Badge variant="secondary" className="text-xs">
                    {getTypeLabel(account.type)}
                  </Badge>
                  <span className="text-xs text-muted-foreground">{account.number}</span>
                </div>

                <div>
                  <p className={`text-2xl font-bold ${
                    account.balance > 0 ? "" : "text-destructive"
                  }`}>
                    {showBalances ? formattedBalance : "••••••••"}
                  </p>
                  {account.connected && account.change !== 0 && (
                    <p className="text-xs flex items-center gap-1 mt-1">
                      {account.change > 0 ? (
                        <>
                          <ArrowUpRight className="h-3 w-3 text-success" />
                          <span className="text-success">+{account.change}%</span>
                        </>
                      ) : (
                        <>
                          <ArrowDownRight className="h-3 w-3 text-destructive" />
                          <span className="text-destructive">{account.change}%</span>
                        </>
                      )}
                      <span className="text-muted-foreground">this month</span>
                    </p>
                  )}
                </div>

                {account.type === "credit" && account.limit && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">Credit Used</span>
                      <span>
                        {showBalances
                          ? `$${(account.limit + account.balance).toLocaleString()} / $${account.limit.toLocaleString()}`
                          : "•••• / ••••"}
                      </span>
                    </div>
                    <Progress value={((account.limit + account.balance) / account.limit) * 100} className="h-1" />
                  </div>
                )}

                {account.type === "loan" && account.balance < 0 && account.interestRate && (
                  <div className="text-xs text-muted-foreground">
                    Interest Rate: {account.interestRate}%
                  </div>
                )}

                {account.type === "savings" && account.interestRate && (
                  <div className="text-xs text-muted-foreground">
                    APY: {account.interestRate}%
                  </div>
                )}

                {!account.connected && (
                  <Button variant="outline" size="sm" className="w-full mt-2" onClick={() => handleReconnect(account.id)}>
                    <LinkIcon className="mr-2 h-4 w-4" />
                    Reconnect Account
                  </Button>
                )}
              </CardContent>
            </Card>
          )
        })}

        {/* Add Account Card */}
        <Card
          className="border-dashed cursor-pointer hover:border-primary transition-colors flex items-center justify-center min-h-[220px]"
          onClick={() => setIsDialogOpen(true)}
        >
          <CardContent className="flex flex-col items-center justify-center p-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted mb-4">
              <Plus className="h-6 w-6 text-muted-foreground" />
            </div>
            <p className="font-medium">Add Account</p>
            <p className="text-sm text-muted-foreground">Link a new bank or credit card</p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
