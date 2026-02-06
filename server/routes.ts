import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import { startBot, handleNewOrder } from "./bot";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  // Start the Discord Bot
  startBot();

  // Webhook Endpoint
  app.post(api.webhook.receive.path, async (req, res) => {
    try {
      const input = api.webhook.receive.input.parse(req.body);
      
      const orderId = await handleNewOrder(input);
      
      if (!orderId) {
        return res.status(500).json({ message: "Failed to process order" });
      }

      res.json({ success: true, orderId });
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      console.error("Webhook Error:", err);
      res.status(500).json({ message: "Internal Server Error" });
    }
  });

  // Stats Endpoint
  app.get(api.stats.get.path, async (req, res) => {
    const topChefs = await storage.getTopChefs(5);
    const topCustomers = await storage.getTopCustomers(5);
    const activeOrders = await storage.getActiveOrders();
    
    res.json({
      topChefs,
      topCustomers,
      activeOrders
    });
  });

  return httpServer;
}
