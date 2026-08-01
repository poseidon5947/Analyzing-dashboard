import Link from "next/link";
import { BarChart3, Globe2, Lightbulb, Settings, Table2, Users } from "lucide-react";
import { Input } from "@/components/ui/input";
import { SystemStatus, ThemeToggle } from "@/components/theme-toggle";

const navItems = [
  { href: "/", label: "Dashboard", icon: BarChart3 },
  { href: "/proposals", label: "Proposals", icon: Table2 },
  { href: "/clients", label: "Clients", icon: Users },
  { href: "/clients/geography", label: "Geography", icon: Globe2 },
  { href: "/insights", label: "Insights", icon: Lightbulb },
  { href: "/settings", label: "Settings", icon: Settings }
];

export function AppNav() {
  return (
    <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1500px] items-center gap-3 px-4 py-3">
        <Link href="/" className="flex shrink-0 items-center gap-2 font-semibold">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-sm text-primary-foreground">FA</span>
          <span className="hidden sm:inline">Freelancer Analyzer</span>
        </Link>
        <nav className="hidden items-center gap-1 lg:flex">
          {navItems.map((item) => (
            <Link key={item.href} href={item.href} className="inline-flex h-9 items-center gap-2 rounded-md px-3 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">
              <item.icon className="h-4 w-4" />
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Input data-global-search placeholder="Search proposals, clients, jobs" className="hidden w-72 md:block" />
          <SystemStatus />
          <ThemeToggle />
        </div>
      </div>
      <nav className="flex gap-1 overflow-x-auto border-t px-2 py-2 lg:hidden">
        {navItems.map((item) => (
          <Link key={item.href} href={item.href} className="inline-flex h-8 shrink-0 items-center gap-2 rounded-md px-2 text-xs text-muted-foreground hover:bg-muted hover:text-foreground">
            <item.icon className="h-3.5 w-3.5" />
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
