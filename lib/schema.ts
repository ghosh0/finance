import { pgTable, text, timestamp, boolean, doublePrecision } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// ==========================================
// 1. BETTER AUTH SCHEMAS
// ==========================================

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("emailVerified").notNull(),
  image: text("image"),
  createdAt: timestamp("createdAt").notNull(),
  updatedAt: timestamp("updatedAt").notNull(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expiresAt").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("createdAt").notNull(),
  updatedAt: timestamp("updatedAt").notNull(),
  ipAddress: text("ipAddress"),
  userAgent: text("userAgent"),
  userId: text("userId").notNull().references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("accountId").notNull(),
  providerId: text("providerId").notNull(),
  userId: text("userId").notNull().references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("accessToken"),
  refreshToken: text("refreshToken"),
  idToken: text("idToken"),
  accessTokenExpiresAt: timestamp("accessTokenExpiresAt"),
  refreshTokenExpiresAt: timestamp("refreshTokenExpiresAt"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("createdAt").notNull(),
  updatedAt: timestamp("updatedAt").notNull(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
  createdAt: timestamp("createdAt"),
  updatedAt: timestamp("updatedAt"),
});

// ==========================================
// 2. FINANCIAL CORE SCHEMAS
// ==========================================

// Financial Accounts
export const financialAccounts = pgTable("financial_account", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  bank: text("bank").notNull(),
  type: text("type").notNull(), // checking, savings, investment, credit, loan
  balance: doublePrecision("balance").notNull().default(0),
  currency: text("currency").notNull().default("USD"),
  number: text("number").notNull(), // Last 4 digits (e.g. "****4521")
  connected: boolean("connected").notNull().default(true),
  interestRate: doublePrecision("interest_rate"), // APY or Loan Interest Rate
  limit: doublePrecision("limit"), // Credit limit for credit card
  color: text("color"), // CSS color name or hex
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Transactions
export const transactions = pgTable("transaction", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  accountId: text("account_id").references(() => financialAccounts.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  amount: doublePrecision("amount").notNull(), // Positive for income, negative for expense
  type: text("type").notNull(), // income, expense
  date: timestamp("date").notNull(),
  category: text("category").notNull(), // e.g. Food & Dining, Shopping, Utilities, etc.
  status: text("status").notNull().default("completed"), // completed, pending, failed
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Budgets
export const budgets = pgTable("budget", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  category: text("category").notNull(), // Food & Dining, Shopping, etc.
  limitAmount: doublePrecision("limit_amount").notNull(),
  month: text("month").notNull(), // YYYY-MM format (e.g. "2026-07")
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Documents metadata
export const documents = pgTable("document", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  size: text("size").notNull(), // formatted size string, e.g. "2.4 MB"
  type: text("type").notNull(), // e.g. pdf, xlsx, png
  category: text("category").notNull(), // e.g. Bank Statements, Investments, Tax Documents
  filePath: text("file_path").notNull(), // local file path on server disk
  uploadedAt: timestamp("uploaded_at").notNull().defaultNow(),
});

// Notifications
export const notifications = pgTable("notification", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  type: text("type").notNull(), // transaction, budget, success, trend, income, reminder, info, investment
  title: text("title").notNull(),
  message: text("message").notNull(),
  read: boolean("read").notNull().default(false),
  dismissed: boolean("dismissed").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// AI Chat messages
export const aiChats = pgTable("ai_chat", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  role: text("role").notNull(), // user, assistant
  content: text("content").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ==========================================
// 3. SCHEMA RELATIONS
// ==========================================

export const userRelations = relations(user, ({ many }) => ({
  sessions: many(session),
  accounts: many(account),
  financialAccounts: many(financialAccounts),
  transactions: many(transactions),
  budgets: many(budgets),
  documents: many(documents),
  notifications: many(notifications),
  aiChats: many(aiChats),
}));

export const financialAccountRelations = relations(financialAccounts, ({ one, many }) => ({
  user: one(user, { fields: [financialAccounts.userId], references: [user.id] }),
  transactions: many(transactions),
}));

export const transactionRelations = relations(transactions, ({ one }) => ({
  user: one(user, { fields: [transactions.userId], references: [user.id] }),
  account: one(financialAccounts, { fields: [transactions.accountId], references: [financialAccounts.id] }),
}));

export const budgetRelations = relations(budgets, ({ one }) => ({
  user: one(user, { fields: [budgets.userId], references: [user.id] }),
}));

export const documentRelations = relations(documents, ({ one }) => ({
  user: one(user, { fields: [documents.userId], references: [user.id] }),
}));

export const notificationRelations = relations(notifications, ({ one }) => ({
  user: one(user, { fields: [notifications.userId], references: [user.id] }),
}));

export const aiChatRelations = relations(aiChats, ({ one }) => ({
  user: one(user, { fields: [aiChats.userId], references: [user.id] }),
}));
