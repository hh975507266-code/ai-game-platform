"use client";

import type { ReactNode } from "react";
import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { StudioErrorBoundary } from "@/components/studio-error-boundary";
import {
  StudioWorkspaceProvider,
  useStudioWorkspace
} from "@/components/studio-workspace-provider";

const navigationItems = [
  { href: "/", label: "Home" },
  { href: "/parse", label: "Parse" },
  { href: "/characters", label: "Character" },
  { href: "/story-tree", label: "StoryTree" },
  { href: "/builder", label: "GameBuilder" },
  { href: "/play", label: "Play" }
] satisfies Array<{ href: Route; label: string }>;

function AppNavigation({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { project, pipeline, busyLabel } = useStudioWorkspace();

  const completedCount = Object.values(pipeline).filter(
    (status) => status === "done"
  ).length;

  return (
    <div className="app-frame">
      <header className="product-nav-shell">
        <div className="product-nav">
          <Link className="product-brand" href="/">
            <span className="product-brand-mark">AI</span>
            <div>
              <strong>AI 游戏自动化生产平台</strong>
              <span>{project.title}</span>
            </div>
          </Link>

          <nav className="product-nav-links" aria-label="Primary">
            {navigationItems.map((item) => (
              <Link
                className={`product-nav-link ${
                  pathname === item.href ? "product-nav-link-active" : ""
                }`}
                href={item.href}
                key={item.href}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="product-nav-status">
            <span className="pill">{busyLabel || `已完成 ${completedCount}/6`}</span>
          </div>
        </div>
      </header>

      {children}
    </div>
  );
}

export function StudioAppFrame({ children }: { children: ReactNode }) {
  return (
    <StudioErrorBoundary>
      <StudioWorkspaceProvider>
        <AppNavigation>{children}</AppNavigation>
      </StudioWorkspaceProvider>
    </StudioErrorBoundary>
  );
}
