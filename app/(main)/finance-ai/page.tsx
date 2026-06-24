"use client"

import { useState, useRef, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  Sparkles,
  Send,
  Lightbulb,
  TrendingUp,
  PiggyBank,
  CreditCard,
  HelpCircle,
  Bot,
  User,
  Copy,
  ThumbsUp,
  ThumbsDown,
  Loader2,
} from "lucide-react"
import { getChatHistory, chatWithAI } from "@/app/actions/finance-ai"

interface Message {
  id: string
  role: "user" | "assistant"
  content: string
  timestamp: Date
}

const suggestions = [
  { icon: Lightbulb, text: "How can I save more money?", category: "Savings" },
  { icon: TrendingUp, text: "Analyze my spending patterns", category: "Analysis" },
  { icon: PiggyBank, text: "Tips for building an emergency fund", category: "Savings" },
  { icon: CreditCard, text: "How to pay off debt faster?", category: "Debt" },
]

const quickActions = [
  { title: "Create Budget", description: "Set up a new budget category" },
  { title: "Set a Goal", description: "Define a savings target" },
  { title: "Analyze Trends", description: "Deep dive into spending" },
  { title: "Get Advice", description: "Personalized financial tips" },
]

export default function FinanceAIPage() {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState("")
  const [isTyping, setIsTyping] = useState(false)
  const [loading, setLoading] = useState(true)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    async function loadHistory() {
      try {
        const history = await getChatHistory()
        setMessages(
          history.map((h: any) => ({
            id: h.id,
            role: h.role,
            content: h.content,
            timestamp: new Date(h.timestamp),
          }))
        )
      } catch (err) {
        console.error("Failed to load chat history:", err)
        // Show a default welcome message on error
        setMessages([
          {
            id: "welcome",
            role: "assistant",
            content: "Hello! I'm your AI financial assistant. I can help you analyze your spending, suggest ways to save money, create budgets, and answer any questions about personal finance. How can I help you today?",
            timestamp: new Date(),
          },
        ])
      } finally {
        setLoading(false)
      }
    }
    loadHistory()
  }, [])

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages])

  const handleSend = async () => {
    if (!input.trim()) return

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: input,
      timestamp: new Date(),
    }

    setMessages((prev) => [...prev, userMessage])
    const userInput = input
    setInput("")
    setIsTyping(true)

    try {
      const result = await chatWithAI(userInput)
      const aiMessage: Message = {
        id: result.id || (Date.now() + 1).toString(),
        role: "assistant",
        content: result.content || "I'm sorry, I couldn't process that request. Please try again.",
        timestamp: new Date(result.timestamp || Date.now()),
      }
      setMessages((prev) => [...prev, aiMessage])
    } catch (err) {
      console.error("AI chat error:", err)
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: "Sorry, something went wrong. Please try again.",
        timestamp: new Date(),
      }
      setMessages((prev) => [...prev, errorMessage])
    } finally {
      setIsTyping(false)
    }
  }

  const renderMessage = (message: Message) => {
    return (
      <div
        key={message.id}
        className={`flex gap-3 ${
          message.role === "user" ? "justify-end" : ""
        }`}
      >
        {message.role === "assistant" && (
          <Avatar className="h-8 w-8">
            <AvatarFallback className="bg-primary text-primary-foreground">
              <Bot className="h-4 w-4" />
            </AvatarFallback>
          </Avatar>
        )}
        <div
          className={`max-w-[80%] rounded-lg p-4 ${
            message.role === "user"
              ? "bg-primary text-primary-foreground"
              : "bg-card border border-border"
          }`}
        >
          <p className="text-sm whitespace-pre-wrap" style={{
            color: message.role === "user" ? "var(--primary-foreground)" : "inherit"
          }}>
            {message.content.split("**").map((part, index) =>
              index % 2 === 1 ? <strong key={index}>{part}</strong> : part
            )}
          </p>
          <div className="flex items-center justify-between mt-2">
            <span className={`text-xs ${
              message.role === "user" ? "text-primary-foreground/70" : "text-muted-foreground"
            }`}>
              {message.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </span>
            {message.role === "assistant" && (
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => navigator.clipboard.writeText(message.content)}>
                  <Copy className="h-3 w-3" />
                </Button>
                <Button variant="ghost" size="icon" className="h-6 w-6">
                  <ThumbsUp className="h-3 w-3" />
                </Button>
                <Button variant="ghost" size="icon" className="h-6 w-6">
                  <ThumbsDown className="h-3 w-3" />
                </Button>
              </div>
            )}
          </div>
        </div>
        {message.role === "user" && (
          <Avatar className="h-8 w-8">
            <AvatarFallback className="bg-chart-4 text-white">
              <User className="h-4 w-4" />
            </AvatarFallback>
          </Avatar>
        )}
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
    <div className="space-y-6 h-[calc(100vh-8rem)]">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Sparkles className="h-8 w-8 text-primary" />
            Finance AI
          </h1>
          <p className="text-muted-foreground">Your intelligent financial assistant</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-4">
        {/* Chat Area */}
        <Card className="lg:col-span-3 flex flex-col h-full overflow-hidden">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2">
              <Bot className="h-5 w-5" />
              AI Chat
            </CardTitle>
            <CardDescription>Ask questions about your finances</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col p-0">
            {/* Messages */}
            <ScrollArea className="flex-1 px-6" ref={scrollRef}>
              <div className="space-y-4 pb-4">
                {messages.map(renderMessage)}
                {isTyping && (
                  <div className="flex gap-3">
                    <Avatar className="h-8 w-8">
                      <AvatarFallback className="bg-primary text-primary-foreground">
                        <Bot className="h-4 w-4" />
                      </AvatarFallback>
                    </Avatar>
                    <div className="bg-card border border-border rounded-lg p-4">
                      <div className="flex gap-1">
                        <span className="h-2 w-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                        <span className="h-2 w-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                        <span className="h-2 w-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </ScrollArea>

            {/* Suggested Prompts */}
            {messages.length <= 1 && (
              <div className="px-6 pb-4">
                <p className="text-xs text-muted-foreground mb-2">Suggested questions:</p>
                <div className="flex flex-wrap gap-2">
                  {suggestions.map((suggestion) => (
                    <Button
                      key={suggestion.text}
                      variant="outline"
                      size="sm"
                      className="h-auto py-2"
                      onClick={() => setInput(suggestion.text)}
                    >
                      <suggestion.icon className="h-4 w-4 mr-2" />
                      {suggestion.text}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {/* Input */}
            <div className="p-4 border-t bg-card">
              <div className="flex gap-2">
                <Input
                  placeholder="Ask anything about your finances..."
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSend()}
                  className="flex-1"
                  disabled={isTyping}
                />
                <Button onClick={handleSend} disabled={!input.trim() || isTyping}>
                  {isTyping ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Sidebar */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium">Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {quickActions.map((action) => (
                <Button
                  key={action.title}
                  variant="outline"
                  className="w-full justify-start h-auto py-2"
                  onClick={() => setInput(action.description)}
                >
                  <div>
                    <p className="font-medium text-sm">{action.title}</p>
                    <p className="text-xs text-muted-foreground text-left">{action.description}</p>
                  </div>
                </Button>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium">AI Capabilities</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-start gap-2">
                <TrendingUp className="h-4 w-4 text-primary mt-0.5" />
                <div>
                  <p className="text-sm font-medium">Spending Analysis</p>
                  <p className="text-xs text-muted-foreground">Deep insights into your transaction patterns</p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <PiggyBank className="h-4 w-4 text-primary mt-0.5" />
                <div>
                  <p className="text-sm font-medium">Savings Suggestions</p>
                  <p className="text-xs text-muted-foreground">Personalized saving strategies</p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <CreditCard className="h-4 w-4 text-primary mt-0.5" />
                <div>
                  <p className="text-sm font-medium">Debt Planning</p>
                  <p className="text-xs text-muted-foreground">Optimal payoff strategies</p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <HelpCircle className="h-4 w-4 text-primary mt-0.5" />
                <div>
                  <p className="text-sm font-medium">Financial Q&A</p>
                  <p className="text-xs text-muted-foreground">Answers to finance questions</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-linear-to-br from-primary/20 to-primary/5 border-primary/20">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-2">
                <Sparkles className="h-4 w-4 text-primary" />
                <Badge variant="secondary" className="text-xs">Pro Feature</Badge>
              </div>
              <p className="text-sm font-medium">Advanced AI Insights</p>
              <p className="text-xs text-muted-foreground mt-1">
                Unlock predictive analytics, tax optimization, and investment recommendations.
              </p>
              <Button size="sm" className="w-full mt-3">
                Upgrade to Pro
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
      <div className="h-px"/>
    </div>
  )
}
