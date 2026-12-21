import { sql } from "drizzle-orm";
import { boolean, check, index, integer, pgEnum, pgTable, primaryKey, real, smallint, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";

/**
 * Database schema. Only signed-in users create rows; signed-out use touches no table.
 * Every user-owned row cascades on user deletion.
 */

// ── Auth.js tables (shape required by @auth/drizzle-adapter) ──────────────────

export const users = pgTable("users", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name"),
  email: text("email").unique(),
  emailVerified: timestamp("email_verified", { mode: "date", withTimezone: true }),
  image: text("image"),
  createdAt: timestamp("created_at", { mode: "date", withTimezone: true }).notNull().defaultNow(),
});

export const accounts = pgTable(
  "accounts",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").$type<"oauth" | "oidc" | "email" | "webauthn">().notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (t) => [primaryKey({ columns: [t.provider, t.providerAccountId] }), index("accounts_user_idx").on(t.userId)],
);

export const sessions = pgTable(
  "sessions",
  {
    sessionToken: text("session_token").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expires: timestamp("expires", { mode: "date", withTimezone: true }).notNull(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const verificationTokens = pgTable(
  "verification_tokens",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { mode: "date", withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.identifier, t.token] })],
);

// ── VeilSearch tables ──────────────────────────────────────────────────────────

export const safeSearchEnum = pgEnum("safe_search", ["off", "moderate", "strict"]);
export const themeEnum = pgEnum("theme", ["system", "dark", "light"]);
export const domainActionEnum = pgEnum("domain_action", ["block", "lower", "raise", "pin"]);

export const userSettings = pgTable(
  "user_settings",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    safeSearch: safeSearchEnum("safe_search").notNull().default("moderate"),
    language: text("language").notNull().default("auto"),
    theme: themeEnum("theme").notNull().default("dark"),
    openInNewTab: boolean("open_in_new_tab").notNull().default(false),
    aiSummaryEnabled: boolean("ai_summary_enabled").notNull().default(false),
    aiSummaryAuto: boolean("ai_summary_auto").notNull().default(false),
    historyEnabled: boolean("history_enabled").notNull().default(false),
    historyRetentionDays: smallint("history_retention_days").notNull().default(30),
    updatedAt: timestamp("updated_at", { mode: "date", withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check("history_retention_days_range", sql`${t.historyRetentionDays} BETWEEN 1 AND 90`)],
);

export const engineWeights = pgTable(
  "engine_weights",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    engine: text("engine").notNull(),
    weight: real("weight").notNull().default(1),
  },
  (t) => [primaryKey({ columns: [t.userId, t.engine] }), check("engine_weight_range", sql`${t.weight} BETWEEN 0 AND 3`)],
);

export const domainRules = pgTable(
  "domain_rules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    domain: text("domain").notNull(),
    action: domainActionEnum("action").notNull(),
    createdAt: timestamp("created_at", { mode: "date", withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("domain_rules_user_domain").on(t.userId, t.domain)],
);

export const savedSearches = pgTable(
  "saved_searches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    query: text("query").notNull(),
    category: text("category").notNull().default("general"),
    label: text("label"),
    createdAt: timestamp("created_at", { mode: "date", withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("saved_searches_user_query").on(t.userId, t.query, t.category),
    check("saved_query_length", sql`char_length(${t.query}) BETWEEN 1 AND 500`),
    check("saved_label_length", sql`${t.label} IS NULL OR char_length(${t.label}) <= 100`),
  ],
);

export const searchHistory = pgTable(
  "search_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    query: text("query").notNull(),
    category: text("category").notNull().default("general"),
    searchedAt: timestamp("searched_at", { mode: "date", withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("search_history_user_time_idx").on(t.userId, t.searchedAt.desc()),
    check("history_query_length", sql`char_length(${t.query}) BETWEEN 1 AND 500`),
  ],
);
