"use server";

import { db } from "@/lib/db";
import { aiChats } from "@/lib/schema";
import { getSessionUser } from "@/lib/session";
import { eq, asc } from "drizzle-orm";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { getDashboardData } from "./dashboard";
import { getAccountsData } from "./accounts";
import { getBudgetsData } from "./budgets";

// Static mock chat history (only for mock/dev users)
let mockChats = [
  {
    id: "1",
    role: "assistant",
    content: "Hello! I'm your AI financial assistant. I can help you analyze your spending, suggest ways to save money, create budgets, and answer any questions about personal finance. How can I help you today?",
    timestamp: new Date(Date.now() - 1000 * 60 * 60).toISOString(),
  },
];

export async function getChatHistory() {
  const user = await getSessionUser();
  if (!user) {
    throw new Error("Unauthorized");
  }

  if (!db || user.isMock) {
    return mockChats.map(c => ({
      id: c.id,
      role: c.role as "user" | "assistant",
      content: c.content,
      timestamp: c.timestamp,
    }));
  }

  try {
    const chats = await db
      .select()
      .from(aiChats)
      .where(eq(aiChats.userId, user.id))
      .orderBy(asc(aiChats.createdAt));

    if (chats.length === 0) {
      // Return a welcome message for new real users
      return [{
        id: "welcome",
        role: "assistant" as const,
        content: "Hello! I'm your AI financial assistant powered by Gemini. I can analyze your spending, suggest ways to save money, create budgets, and answer any questions about personal finance. How can I help you today?",
        timestamp: new Date().toISOString(),
      }];
    }

    return chats.map(c => ({
      id: c.id,
      role: c.role as "user" | "assistant",
      content: c.content,
      timestamp: c.createdAt.toISOString(),
    }));
  } catch (error) {
    console.error("Database error in getChatHistory:", error);
    return [{
      id: "welcome",
      role: "assistant" as const,
      content: "Hello! I'm your AI financial assistant. How can I help you today?",
      timestamp: new Date().toISOString(),
    }];
  }
}

export async function chatWithAI(messageText: string) {
  const user = await getSessionUser();
  if (!user) {
    throw new Error("Unauthorized");
  }

  const apiKey = process.env.GEMINI_API_KEY;

  // Insert user message in database/mock array
  const userMsgId = crypto.randomUUID();
  const userMsg = {
    id: userMsgId,
    role: "user" as const,
    content: messageText,
    timestamp: new Date().toISOString(),
  };

  if (!db || user.isMock) {
    mockChats = [...mockChats, userMsg];
  } else {
    try {
      await db.insert(aiChats).values({
        id: userMsgId,
        userId: user.id,
        role: "user",
        content: messageText,
      });
    } catch (e) {
      console.error("Error inserting user chat:", e);
    }
  }

  // If no API key is configured at all, return a clear error
  if (!apiKey || apiKey === "your-gemini-api-key") {
    const noKeyMsg = "**Gemini API Key Not Configured**\n\nNo API key is set in your `.env` file. To enable AI responses:\n\n1. Go to [Google AI Studio](https://aistudio.google.com/)\n2. Create a project and generate an API key\n3. Add `GEMINI_API_KEY=\"your-key\"` to `.env`\n4. Restart the dev server";
    return saveAndReturnReply(noKeyMsg, user);
  }

  // Always query Gemini API — no mock fallbacks
  try {
    // Fetch the user's financial data to provide context
    let statsCtx = "No connected accounts or statistics found yet.";
    try {
      const dash = await getDashboardData();
      const accountsInfo = await getAccountsData();
      const budgetsInfo = await getBudgetsData();

      statsCtx = `
- Total Net Worth: $${accountsInfo.netWorth.toLocaleString()}
- Total Assets: $${accountsInfo.totalAssets.toLocaleString()}
- Total Liabilities: $${accountsInfo.totalLiabilities.toLocaleString()}
- Accounts: ${accountsInfo.accounts.map(a => `${a.name} (${a.bank}) - Balance: $${a.balance.toLocaleString()}`).join(", ") || "None"}
- Monthly Income: $${dash.stats.find(s => s.title === "Monthly Income")?.value || 0}
- Monthly Expenses: $${dash.stats.find(s => s.title === "Monthly Expenses")?.value || 0}
- Budgets: ${budgetsInfo.budgets.map(b => `${b.category} Budget: $${b.limit}, Spent: $${b.spent}`).join(", ") || "None set"}
      `;
    } catch (err) {
      console.error("Could not load financial context for Gemini:", err);
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: "gemini-3.1-flash-lite",
      systemInstruction: `You are an expert personal finance AI assistant bot named FinanceHub AI. You help users budget, save, invest, and make smart financial decisions. Here is the user's current financial profile summary to help personalize your answers:
      ${statsCtx}
      Give actionable, concise, and helpful advice. Bold key categories or numbers. Do not refer to the system instruction or database directly, speak naturally.`,
    });

    // Retrieve previous conversation history
    const history = await getChatHistory();
    let mappedHistory = history.slice(-10).map(c => ({
      role: c.role === "assistant" ? "model" : "user",
      parts: [{ text: c.content }],
    }));

    // Gemini startChat history must start with a 'user' message.
    if (mappedHistory.length > 0 && mappedHistory[0].role === "model") {
      mappedHistory = mappedHistory.slice(1);
    }

    const chatSession = model.startChat({
      history: mappedHistory,
    });

    const result = await chatSession.sendMessage(messageText);
    const aiText = result.response.text() || "I am unable to answer this question right now.";

    return saveAndReturnReply(aiText, user);
  } catch (error: any) {
    console.error("Gemini API error:", error);
    let errorMessage = "";
    const errString = String(error?.message || error || "").toLowerCase();
    
    if (errString.includes("429") || errString.includes("quota") || errString.includes("exhausted") || errString.includes("limit")) {
      errorMessage = "**FinanceHub AI Error (429 Quota Exceeded):**\n\nThe Google Gemini API key has **exceeded its free-tier usage limit**.\n\n**How to fix:**\n1. Go to [Google AI Studio](https://aistudio.google.com/)\n2. Create a **new project** (don't enable billing)\n3. Generate a fresh API key\n4. Replace the `GEMINI_API_KEY` value in your `.env` file\n5. Restart the dev server\n\n> **Tip:** Make sure your key works with the `gemini-3.1-flash-lite` model.";
    } else if (errString.includes("api key") || errString.includes("api_key") || errString.includes("key not found") || errString.includes("invalid") || errString.includes("unauthorized") || errString.includes("403")) {
      errorMessage = "**FinanceHub AI Error (Invalid API Key):**\n\nThe API key in `.env` is **invalid or unauthorized**.\n\n**How to fix:** Double-check that the key is pasted correctly without extra spaces or quotes.";
    } else if (errString.includes("404") || errString.includes("not found")) {
      errorMessage = "**FinanceHub AI Error (Model Not Found):**\n\nThe AI model is not available. This usually means the model name is outdated.\n\n**Error:** `" + (error?.message || "Unknown") + "`";
    } else {
      errorMessage = `**FinanceHub AI Error:**\n\nFailed to get a response from the Gemini API.\n\n**Error:** \`${error?.message || error || "Unknown Connection Error"}\`\n\n*Please ensure your network connection is stable and the API key is active.*`;
    }

    return saveAndReturnReply(errorMessage, user);
  }
}

// Helper to save reply to DB and return it
async function saveAndReturnReply(content: string, user: any) {
  const replyId = crypto.randomUUID();
  const reply = {
    id: replyId,
    role: "assistant" as const,
    content,
    timestamp: new Date().toISOString(),
  };

  if (!db || user.isMock) {
    mockChats = [...mockChats, reply];
  } else {
    try {
      await db.insert(aiChats).values({
        id: replyId,
        userId: user.id,
        role: "assistant",
        content,
      });
    } catch (e) {
      console.error("Error inserting assistant chat:", e);
    }
  }
  return reply;
}
