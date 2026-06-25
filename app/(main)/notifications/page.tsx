"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Bell,
  CheckCheck,
  TrendingUp,
  TrendingDown,
  AlertCircle,
  Info,
  DollarSign,
  PiggyBank,
  Calendar,
  CreditCard,
  CheckCircle,
  X,
  Loader2,
} from "lucide-react"
import { getNotifications, dismissNotification, markAllNotificationsAsRead } from "@/app/actions/notifications"

interface Notification {
  id: string
  type: string
  title: string
  message: string
  time: string
  read: boolean
  color: string
}

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  transaction: CreditCard,
  budget: AlertCircle,
  success: CheckCircle,
  trend: TrendingUp,
  income: DollarSign,
  reminder: Calendar,
  info: Info,
  investment: PiggyBank,
}

export default function NotificationsPage() {
  const [allNotifications, setAllNotifications] = useState<Notification[]>([])
  const [unread, setUnread] = useState<Notification[]>([])
  const [alerts, setAlerts] = useState<Notification[]>([])
  const [updates, setUpdates] = useState<Notification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadNotifications()
  }, [])

  async function loadNotifications() {
    try {
      const result = await getNotifications()
      setAllNotifications(result.all || [])
      setUnread(result.unread || [])
      setAlerts(result.alerts || [])
      setUpdates(result.updates || [])
      setUnreadCount(result.unreadCount || 0)
    } catch (err) {
      console.error("Failed to load notifications:", err)
    } finally {
      setLoading(false)
    }
  }

  async function handleDismiss(id: string) {
    try {
      await dismissNotification(id)
      await loadNotifications()
    } catch (err) {
      console.error("Dismiss failed:", err)
    }
  }

  async function handleMarkAllRead() {
    try {
      await markAllNotificationsAsRead()
      await loadNotifications()
    } catch (err) {
      console.error("Mark all read failed:", err)
    }
  }

  function renderNotification(notification: Notification, showDismiss = false) {
    const IconComp = iconMap[notification.type] || Info
    return (
      <div
        key={notification.id}
        className={`flex items-start gap-4 p-4 hover:bg-muted/50 transition-colors cursor-pointer ${
          !notification.read ? "bg-muted/30" : ""
        }`}
      >
        <div className={`flex h-10 w-10 items-center justify-center rounded-full bg-muted ${notification.color}`}>
          <IconComp className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <p className={`text-sm font-medium ${!notification.read ? "text-foreground" : "text-muted-foreground"}`}>
              {notification.title}
            </p>
            <span className="text-xs text-muted-foreground whitespace-nowrap">
              {notification.time}
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-1">{notification.message}</p>
          {!notification.read && (
            <Button variant="destructive" size="sm" className="mt-2" onClick={() => handleDismiss(notification.id)}>
              Dismiss
            </Button>
          )}
        </div>
        {!notification.read && (
          <div className="h-2 w-2 rounded-full bg-primary" />
        )}
      </div>
    )
  }

  function renderEmptyState() {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <Bell className="h-12 w-12 text-muted-foreground mb-4" />
        <h3 className="text-lg font-semibold">No notifications</h3>
        <p className="text-sm text-muted-foreground text-center max-w-sm mt-1">
          You&apos;re all caught up! Notifications about your transactions, budgets, and financial activity will appear here.
        </p>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Bell className="h-8 w-8" />
            Notifications
            {unreadCount > 0 && (
              <Badge variant="default" className="ml-2">
                {unreadCount} new
              </Badge>
            )}
          </h1>
          <p className="text-muted-foreground">Stay updated on your financial activity</p>
        </div>
        <Button variant="outline" onClick={handleMarkAllRead} disabled={unreadCount === 0}>
          <CheckCheck className="mr-2 h-4 w-4" />
          Mark all as read
        </Button>
      </div>

      <Tabs defaultValue="all" className="space-y-4">
        <TabsList>
          <TabsTrigger value="all">
            All
            <Badge variant="secondary" className="ml-2">{allNotifications.length}</Badge>
          </TabsTrigger>
          <TabsTrigger value="unread">
            Unread
            <Badge variant="secondary" className="ml-2">{unreadCount}</Badge>
          </TabsTrigger>
          <TabsTrigger value="alerts">Alerts</TabsTrigger>
          <TabsTrigger value="updates">Updates</TabsTrigger>
        </TabsList>

        <TabsContent value="all">
          <Card>
            <CardContent className="p-0">
              {allNotifications.length === 0 ? renderEmptyState() : (
                <ScrollArea className="h-[calc(100vh-20rem)]">
                  <div className="divide-y divide-border">
                    {allNotifications.map((n) => renderNotification(n))}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="unread">
          <Card>
            <CardContent className="p-0">
              {unread.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16">
                  <CheckCheck className="h-12 w-12 text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold">All caught up!</h3>
                  <p className="text-sm text-muted-foreground">No unread notifications.</p>
                </div>
              ) : (
                <ScrollArea className="h-[calc(100vh-20rem)]">
                  <div className="divide-y divide-border">
                    {unread.map((n) => renderNotification(n, true))}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="alerts">
          <Card>
            <CardContent className="p-0">
              {alerts.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16">
                  <AlertCircle className="h-12 w-12 text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold">No alerts</h3>
                  <p className="text-sm text-muted-foreground">No budget or transaction alerts right now.</p>
                </div>
              ) : (
                <ScrollArea className="h-[calc(100vh-20rem)]">
                  <div className="divide-y divide-border">
                    {alerts.map((n) => renderNotification(n))}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="updates">
          <Card>
            <CardContent className="p-0">
              {updates.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16">
                  <Info className="h-12 w-12 text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold">No updates</h3>
                  <p className="text-sm text-muted-foreground">No financial updates at this time.</p>
                </div>
              ) : (
                <ScrollArea className="h-[calc(100vh-20rem)]">
                  <div className="divide-y divide-border">
                    {updates.map((n) => renderNotification(n))}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Notification Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium">Notification Preferences</CardTitle>
          <CardDescription>Manage how and when you receive notifications</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4">
            <Button variant="outline">Configure Alerts</Button>
            <Button variant="outline">Email Settings</Button>
            <Button variant="outline">Push Notifications</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
