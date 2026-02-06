import { pgTable, text, serial, integer, boolean, timestamp, decimal, varchar } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// === TABLE DEFINITIONS ===

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  discordId: varchar("discord_id", { length: 255 }).notNull().unique(),
  username: varchar("username", { length: 255 }).notNull(),
  pointsChef: integer("points_chef").default(0).notNull(),
  pointsCustomer: integer("points_customer").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const orders = pgTable("orders", {
  id: serial("id").primaryKey(),
  // Internal tracking ID
  orderId: varchar("order_id", { length: 50 }).unique().notNull(), 
  
  // Customer info
  customerUsername: varchar("customer_username", { length: 255 }).notNull(),
  discordUserId: varchar("discord_user_id", { length: 255 }), // Can be null if not found
  
  // Bill info
  originalBill: decimal("original_bill", { precision: 10, scale: 2 }).notNull(),
  discountPercent: decimal("discount_percent", { precision: 5, scale: 2 }).default("0"),
  finalBill: decimal("final_bill", { precision: 10, scale: 2 }).notNull(),
  
  // Status
  status: varchar("status", { length: 20 }).default("open").notNull(), // open, claimed, completed, cancelled
  
  // Chef info
  chefUsername: varchar("chef_username", { length: 255 }),
  chefDiscordId: varchar("chef_discord_id", { length: 255 }),
  
  // Discord Context
  channelId: varchar("channel_id", { length: 255 }), // The private ticket channel ID
  embedMessageId: varchar("embed_message_id", { length: 255 }), // ID of the order embed in the main channel
  
  // Order Details from Webhook
  details: text("details"),
  
  createdAt: timestamp("created_at").defaultNow(),
  completedAt: timestamp("completed_at"),
});

export const discounts = pgTable("discounts", {
  id: serial("id").primaryKey(),
  orderId: varchar("order_id", { length: 50 }).notNull(),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  description: text("description"),
  chefUsername: varchar("chef_username", { length: 255 }).notNull(),
  customerUsername: varchar("customer_username", { length: 255 }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// === RELATIONS ===
export const usersRelations = relations(users, ({ many }) => ({
  // Add relations if needed
}));

// === BASE SCHEMAS ===
export const insertUserSchema = createInsertSchema(users).omit({ id: true, createdAt: true });
export const insertOrderSchema = createInsertSchema(orders).omit({ id: true, createdAt: true, completedAt: true });
export const insertDiscountSchema = createInsertSchema(discounts).omit({ id: true, createdAt: true });

// === EXPLICIT API CONTRACT TYPES ===

export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;

export type Order = typeof orders.$inferSelect;
export type InsertOrder = z.infer<typeof insertOrderSchema>;

export type Discount = typeof discounts.$inferSelect;
export type InsertDiscount = z.infer<typeof insertDiscountSchema>;

// Webhook Payload Type (from website)
export const webhookPayloadSchema = z.object({
  discordUser: z.string(), // "username" or "username#1234"
  totalBill: z.union([z.string(), z.number()]),
  discountPercent: z.union([z.string(), z.number()]).optional().default(0),
  items: z.string().optional(), // Or array of items, depending on webhook format
  instructions: z.string().optional(),
});

export type WebhookPayload = z.infer<typeof webhookPayloadSchema>;

// Stats Response
export type StatsResponse = {
  topChefs: User[];
  topCustomers: User[];
  activeOrders: number;
};
