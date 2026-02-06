import { db } from "./db";
import {
  users, orders, discounts,
  type User, type InsertUser,
  type Order, type InsertOrder,
  type Discount, type InsertDiscount
} from "@shared/schema";
import { eq, desc, sql } from "drizzle-orm";

export interface IStorage {
  // Users
  getUserByDiscordId(discordId: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUserPoints(discordId: string, type: 'chef' | 'customer', points: number): Promise<User>;
  resetLeaderboard(): Promise<void>;
  getTopChefs(limit?: number): Promise<User[]>;
  getTopCustomers(limit?: number): Promise<User[]>;

  // Orders
  createOrder(order: InsertOrder): Promise<Order>;
  getOrder(orderId: string): Promise<Order | undefined>;
  getOrderByChannelId(channelId: string): Promise<Order | undefined>;
  updateOrder(id: number, updates: Partial<Order>): Promise<Order>;
  getActiveOrders(): Promise<number>;

  // Discounts
  createDiscount(discount: InsertDiscount): Promise<Discount>;
}

export class DatabaseStorage implements IStorage {
  async getUserByDiscordId(discordId: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.discordId, discordId));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async updateUserPoints(discordId: string, type: 'chef' | 'customer', points: number): Promise<User> {
    // If setting absolute points, use the value. If adding, logic should be handled by caller or specific method. 
    // Here we assume "set" semantic or "update" semantic. 
    // The prompt says "Allows admin to edit... new points". So this is a SET operation.
    // For ",close" command, we increment. 
    // Let's make this generic: if caller passes the new total, we set it.
    
    // However, for atomic increments, we might want a specific method.
    // Let's stick to simple "update" for now, caller calculates new value or we use sql increment.
    
    const field = type === 'chef' ? users.pointsChef : users.pointsCustomer;
    
    const [updated] = await db.update(users)
      .set({ [type === 'chef' ? 'pointsChef' : 'pointsCustomer']: points })
      .where(eq(users.discordId, discordId))
      .returning();
    return updated;
  }
  
  async incrementUserPoints(discordId: string, type: 'chef' | 'customer', amount: number): Promise<User> {
    const field = type === 'chef' ? users.pointsChef : users.pointsCustomer;
    const [updated] = await db.update(users)
      .set({ 
        [type === 'chef' ? 'pointsChef' : 'pointsCustomer']: sql`${field} + ${amount}` 
      })
      .where(eq(users.discordId, discordId))
      .returning();
    return updated;
  }

  async resetLeaderboard(): Promise<void> {
    await db.update(users).set({ pointsChef: 0, pointsCustomer: 0 });
  }

  async getTopChefs(limit = 10): Promise<User[]> {
    return db.select().from(users)
      .orderBy(desc(users.pointsChef))
      .limit(limit);
  }

  async getTopCustomers(limit = 10): Promise<User[]> {
    return db.select().from(users)
      .orderBy(desc(users.pointsCustomer))
      .limit(limit);
  }

  async createOrder(insertOrder: InsertOrder): Promise<Order> {
    const [order] = await db.insert(orders).values(insertOrder).returning();
    return order;
  }

  async getOrder(orderId: string): Promise<Order | undefined> {
    const [order] = await db.select().from(orders).where(eq(orders.orderId, orderId));
    return order;
  }

  async getOrderByChannelId(channelId: string): Promise<Order | undefined> {
    const [order] = await db.select().from(orders).where(eq(orders.channelId, channelId));
    return order;
  }

  async updateOrder(id: number, updates: Partial<Order>): Promise<Order> {
    const [updated] = await db.update(orders)
      .set(updates)
      .where(eq(orders.id, id))
      .returning();
    return updated;
  }

  async getActiveOrders(): Promise<number> {
    const [result] = await db.select({ count: sql<number>`count(*)` })
      .from(orders)
      .where(sql`${orders.status} = 'open' OR ${orders.status} = 'claimed'`);
    return result.count;
  }

  async createDiscount(insertDiscount: InsertDiscount): Promise<Discount> {
    const [discount] = await db.insert(discounts).values(insertDiscount).returning();
    return discount;
  }
}

export const storage = new DatabaseStorage();
