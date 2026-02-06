import { motion } from "framer-motion";
import { Trophy, Medal, User, Crown } from "lucide-react";
import { type User as UserType } from "@shared/schema";

interface LeaderboardTableProps {
  title: string;
  data: UserType[];
  type: "chef" | "customer";
  delay?: number;
}

export function LeaderboardTable({ title, data, type, delay = 0 }: LeaderboardTableProps) {
  const isChef = type === "chef";
  
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay }}
      className="bg-card/50 backdrop-blur-sm border border-white/5 rounded-2xl overflow-hidden shadow-xl flex flex-col h-full"
    >
      <div className="p-6 border-b border-white/5 flex items-center justify-between bg-white/[0.02]">
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-lg ${isChef ? 'bg-primary/10 text-primary' : 'bg-secondary/10 text-secondary'}`}>
            {isChef ? <Crown className="w-5 h-5" /> : <User className="w-5 h-5" />}
          </div>
          <h3 className="font-display font-bold text-xl">{title}</h3>
        </div>
        <div className="text-xs font-mono text-muted-foreground bg-white/5 px-2 py-1 rounded">
          TOP {data.length}
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        {data.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground">
            No data available yet.
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {data.map((user, index) => {
              const points = isChef ? user.pointsChef : user.pointsCustomer;
              let RankIcon = null;
              let rankColor = "text-muted-foreground";
              
              if (index === 0) {
                RankIcon = Trophy;
                rankColor = "text-yellow-500";
              } else if (index === 1) {
                RankIcon = Medal;
                rankColor = "text-gray-300";
              } else if (index === 2) {
                RankIcon = Medal;
                rankColor = "text-amber-700";
              }

              return (
                <div 
                  key={user.id}
                  className="p-4 flex items-center justify-between hover:bg-white/[0.02] transition-colors group"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-8 flex justify-center font-bold font-mono text-lg">
                      {RankIcon ? (
                        <RankIcon className={`w-6 h-6 ${rankColor}`} />
                      ) : (
                        <span className="text-muted-foreground/50">#{index + 1}</span>
                      )}
                    </div>
                    
                    <div className="flex flex-col">
                      <span className="font-semibold text-foreground group-hover:text-primary transition-colors">
                        {user.username}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        ID: {user.discordId.substring(0, 8)}...
                      </span>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className={`text-lg font-bold font-display ${isChef ? 'text-primary' : 'text-secondary'}`}>
                      {points}
                    </span>
                    <span className="text-xs text-muted-foreground block uppercase tracking-wider font-medium">Points</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </motion.div>
  );
}
