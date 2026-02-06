import React from "react";
import { Link } from "wouter";
import { UtensilsCrossed, LayoutDashboard, Terminal } from "lucide-react";
import { cn } from "@/lib/utils";

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[url('https://images.unsplash.com/photo-1555396273-367ea4eb4db5?q=80&w=2574&auto=format&fit=crop')] bg-cover bg-fixed bg-center">
      <div className="min-h-screen bg-background/95 backdrop-blur-sm flex flex-col">
        {/* Navigation */}
        <header className="sticky top-0 z-50 border-b border-white/10 bg-background/80 backdrop-blur-md">
          <div className="container mx-auto px-4 h-16 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center border border-primary/20">
                <UtensilsCrossed className="w-6 h-6 text-primary" />
              </div>
              <div>
                <h1 className="text-xl font-bold leading-none tracking-tight">OrderBot</h1>
                <p className="text-xs text-muted-foreground font-medium">Command Center</p>
              </div>
            </div>

            <nav className="flex items-center gap-6">
              <Link href="/" className={cn(
                "text-sm font-medium transition-colors hover:text-primary flex items-center gap-2",
                "text-primary" // Active state hardcoded for single page app
              )}>
                <LayoutDashboard className="w-4 h-4" />
                Dashboard
              </Link>
              <a 
                href="#" 
                className="text-sm font-medium text-muted-foreground hover:text-primary transition-colors flex items-center gap-2"
                onClick={(e) => e.preventDefault()}
              >
                <Terminal className="w-4 h-4" />
                Commands
              </a>
            </nav>
            
            <div className="hidden md:flex items-center gap-3">
              <div className="px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center gap-2">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                <span className="text-xs font-semibold text-emerald-500">System Online</span>
              </div>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 container mx-auto px-4 py-8 md:py-12">
          {children}
        </main>

        <footer className="border-t border-white/5 bg-black/20 py-8">
          <div className="container mx-auto px-4 text-center text-muted-foreground text-sm">
            <p>&copy; 2024 OrderBot System. Connected to Discord.</p>
          </div>
        </footer>
      </div>
    </div>
  );
}
