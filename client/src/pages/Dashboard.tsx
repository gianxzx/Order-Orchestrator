import { Layout } from "@/components/Layout";
import { StatsCard } from "@/components/StatsCard";
import { LeaderboardTable } from "@/components/LeaderboardTable";
import { useStats } from "@/hooks/use-stats";
import { Activity, Users, ChefHat, ShoppingBag, ServerCrash } from "lucide-react";
import { motion } from "framer-motion";

export default function Dashboard() {
  const { data: stats, isLoading, isError } = useStats();

  if (isError) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center min-h-[50vh] text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center">
            <ServerCrash className="w-8 h-8 text-destructive" />
          </div>
          <h2 className="text-2xl font-bold font-display">Connection Failed</h2>
          <p className="text-muted-foreground max-w-md">
            Unable to fetch live data from the OrderBot. Please check if the backend is running.
          </p>
        </div>
      </Layout>
    );
  }

  // Loading Skeleton
  if (isLoading || !stats) {
    return (
      <Layout>
        <div className="space-y-8 animate-pulse">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-40 bg-card/50 rounded-2xl border border-white/5" />
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 h-96">
            <div className="bg-card/50 rounded-2xl border border-white/5 h-full" />
            <div className="bg-card/50 rounded-2xl border border-white/5 h-full" />
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-10">
        {/* Welcome Section */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-2"
          >
            <h2 className="text-4xl md:text-5xl font-bold font-display text-white">
              Live Overview
            </h2>
            <p className="text-lg text-muted-foreground">
              Real-time metrics from your Discord community.
            </p>
          </motion.div>
          
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex items-center gap-2 text-sm text-muted-foreground bg-card/40 border border-white/5 px-4 py-2 rounded-full backdrop-blur-sm"
          >
            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            Last updated just now
          </motion.div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <StatsCard
            label="Active Orders"
            value={stats.activeOrders}
            icon={ShoppingBag}
            color="accent"
            trend="Current processing queue"
            delay={0.1}
          />
          <StatsCard
            label="Top Chef Score"
            value={stats.topChefs[0]?.pointsChef || 0}
            icon={ChefHat}
            color="primary"
            trend={stats.topChefs[0] ? `Leader: ${stats.topChefs[0].username}` : "No chefs yet"}
            delay={0.2}
          />
          <StatsCard
            label="Top Customer Score"
            value={stats.topCustomers[0]?.pointsCustomer || 0}
            icon={Users}
            color="secondary"
            trend={stats.topCustomers[0] ? `Leader: ${stats.topCustomers[0].username}` : "No customers yet"}
            delay={0.3}
          />
        </div>

        {/* Leaderboards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <LeaderboardTable 
            title="Chef Leaderboard" 
            data={stats.topChefs} 
            type="chef"
            delay={0.4}
          />
          <LeaderboardTable 
            title="Customer Leaderboard" 
            data={stats.topCustomers} 
            type="customer"
            delay={0.5}
          />
        </div>
      </div>
    </Layout>
  );
}
