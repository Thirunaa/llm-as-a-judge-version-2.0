"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  Scale,
  LayoutDashboard,
  FolderOpen,
  FileText,
  SlidersHorizontal,
  Cpu,
  Database,
  PlayCircle,
  BarChart3,
  Users,
  LogOut,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  pattern?: RegExp;
}

const topNavItems: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Projects", href: "/projects", icon: FolderOpen, pattern: /^\/projects/ },
];

const projectNavItems: NavItem[] = [
  { label: "Instructions", href: "instructions", icon: FileText },
  { label: "Rubrics", href: "rubrics", icon: SlidersHorizontal },
  { label: "Models", href: "models", icon: Cpu },
  { label: "Datasets", href: "datasets", icon: Database },
  { label: "Evaluations", href: "evaluations", icon: PlayCircle },
  { label: "ML Metrics", href: "ml-metrics", icon: BarChart3 },
  { label: "Human Review", href: "review", icon: Users },
];

interface SidebarProps {
  projectSlug?: string;
  projectName?: string;
}

export function Sidebar({ projectSlug, projectName }: SidebarProps) {
  const pathname = usePathname();

  return (
    <aside className="flex h-screen w-60 flex-col border-r bg-[hsl(var(--sidebar))] text-[hsl(var(--sidebar-foreground))]">
      {/* Logo */}
      <div className="flex h-14 items-center gap-2.5 border-b border-[hsl(var(--sidebar-border))] px-4">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary">
          <Scale className="h-4 w-4 text-primary-foreground" />
        </div>
        <span className="font-semibold text-sm tracking-tight">LLM-as-a-Judge</span>
      </div>

      <nav className="flex flex-col gap-1 p-3 flex-1 overflow-y-auto">
        {/* Top nav */}
        {topNavItems.map((item) => {
          const active = item.pattern
            ? item.pattern.test(pathname)
            : pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors",
                active
                  ? "bg-[hsl(var(--sidebar-accent))] text-white"
                  : "text-[hsl(var(--sidebar-muted-foreground))] hover:bg-[hsl(var(--sidebar-muted))] hover:text-white"
              )}
            >
              <item.icon className="h-4 w-4 shrink-0" />
              {item.label}
            </Link>
          );
        })}

        {/* Project sub-nav */}
        {projectSlug && (
          <>
            <div className="mt-4 mb-1 flex items-center gap-1.5 px-3">
              <ChevronRight className="h-3 w-3 text-[hsl(var(--sidebar-muted-foreground))]" />
              <span className="text-xs font-medium text-[hsl(var(--sidebar-muted-foreground))] truncate">
                {projectName ?? projectSlug}
              </span>
            </div>
            {projectNavItems.map((item) => {
              const href = `/projects/${projectSlug}/${item.href}`;
              const active = pathname.startsWith(href);
              return (
                <Link
                  key={item.href}
                  href={href}
                  className={cn(
                    "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors pl-6",
                    active
                      ? "bg-[hsl(var(--sidebar-accent))] text-white"
                      : "text-[hsl(var(--sidebar-muted-foreground))] hover:bg-[hsl(var(--sidebar-muted))] hover:text-white"
                  )}
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </Link>
              );
            })}
          </>
        )}
      </nav>

      {/* Sign out */}
      <div className="border-t border-[hsl(var(--sidebar-border))] p-3">
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start gap-2.5 text-[hsl(var(--sidebar-muted-foreground))] hover:bg-[hsl(var(--sidebar-muted))] hover:text-white"
          onClick={() => signOut({ callbackUrl: "/auth/signin" })}
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </Button>
      </div>
    </aside>
  );
}
