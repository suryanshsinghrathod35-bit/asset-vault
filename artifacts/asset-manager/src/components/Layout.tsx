import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  TrendingUp,
  LayoutDashboard,
  Car,
  Laptop,
  Gem,
  MapPin,
  Menu,
  X,
  LogOut,
  ChevronRight,
  Package,
} from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/assets", label: "All Assets", icon: Package },
  { href: "/assets?category=vehicle", label: "Vehicles", icon: Car },
  { href: "/assets?category=electronics", label: "Electronics", icon: Laptop },
  { href: "/assets?category=jewellery", label: "Jewellery", icon: Gem },
  { href: "/assets?category=land", label: "Land", icon: MapPin },
];

// Bottom nav items shown on mobile only
const bottomNavItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/assets", label: "Assets", icon: Package },
];

function getDisplayName(user: { email?: string | null; user_metadata?: Record<string, unknown> } | null): string {
  if (!user) return "";
  const meta = user.user_metadata as Record<string, unknown> | undefined;
  if (meta?.full_name && String(meta.full_name).trim()) return String(meta.full_name).trim();
  return user.email?.split("@")[0] ?? "";
}

function getInitials(user: { email?: string | null; user_metadata?: Record<string, unknown> } | null): string {
  if (!user) return "U";
  const meta = user.user_metadata as Record<string, unknown> | undefined;
  if (meta?.full_name && String(meta.full_name).trim()) {
    const parts = String(meta.full_name).trim().split(" ").filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    return parts[0].slice(0, 2).toUpperCase();
  }
  return user.email?.slice(0, 2).toUpperCase() ?? "U";
}

function useIsActive(href: string) {
  const [location] = useLocation();
  if (href === "/") return location === "/";
  return (
    location.startsWith(href.split("?")[0]) &&
    (href.includes("?")
      ? location.includes(href.split("?")[1])
      : !new URLSearchParams(window.location.search).get("category") || href === "/assets")
  );
}

// ── Full sidebar (desktop ≥1024px) ──────────────────────────────────────────

function NavItem({ item, onClick }: { item: typeof navItems[0]; onClick?: () => void }) {
  const isActive = useIsActive(item.href);
  const Icon = item.icon;
  return (
    <Link href={item.href} onClick={onClick}>
      <div
        className={cn(
          "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer",
          isActive
            ? "bg-sidebar-accent text-sidebar-foreground"
            : "text-sidebar-foreground/60 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
        )}
        data-testid={`nav-${item.label.toLowerCase().replace(/\s+/g, "-")}`}
      >
        <Icon className="w-4 h-4 shrink-0" />
        {item.label}
        {isActive && <ChevronRight className="w-3 h-3 ml-auto opacity-60" />}
      </div>
    </Link>
  );
}

function Sidebar({ onClose }: { onClose?: () => void }) {
  const { user, signOut } = useAuth();
  const displayName = getDisplayName(user);
  const initials = getInitials(user);

  return (
    <div className="flex flex-col h-full bg-sidebar text-sidebar-foreground">
      <div className="flex items-center justify-between p-4 border-b border-sidebar-border">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
            <TrendingUp className="w-4 h-4" />
          </div>
          <span className="font-semibold text-sidebar-foreground">AssetVault</span>
        </div>
        {onClose && (
          <button onClick={onClose} className="text-sidebar-foreground/60 hover:text-sidebar-foreground lg:hidden">
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
        {navItems.map((item) => (
          <NavItem key={item.href + item.label} item={item} onClick={onClose} />
        ))}
      </nav>

      <div className="p-3 border-t border-sidebar-border">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-sidebar-accent/60 transition-colors"
              data-testid="button-user-menu"
            >
              <Avatar className="w-7 h-7">
                <AvatarFallback className="text-xs bg-sidebar-primary text-sidebar-primary-foreground">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 text-left min-w-0">
                {displayName && (
                  <p className="text-xs font-semibold text-sidebar-foreground truncate">{displayName}</p>
                )}
                <p className="text-xs text-sidebar-foreground/60 truncate">{user?.email}</p>
              </div>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={signOut} data-testid="button-logout">
              <LogOut className="w-4 h-4 mr-2" />
              Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

// ── Collapsed icon-only sidebar (tablet 768px–1024px) ───────────────────────

function CollapsedNavIcon({ item }: { item: typeof navItems[0] }) {
  const isActive = useIsActive(item.href);
  const Icon = item.icon;
  return (
    <Link href={item.href}>
      <div
        title={item.label}
        className={cn(
          "w-10 h-10 rounded-lg flex items-center justify-center transition-colors cursor-pointer",
          isActive
            ? "bg-sidebar-accent text-sidebar-foreground"
            : "text-sidebar-foreground/60 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
        )}
      >
        <Icon className="w-4.5 h-4.5" />
      </div>
    </Link>
  );
}

function CollapsedSidebar() {
  const { user, signOut } = useAuth();
  const initials = getInitials(user);

  return (
    <div className="flex flex-col h-full bg-sidebar text-sidebar-foreground items-center py-4 gap-1">
      {/* Logo mark */}
      <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-sidebar-primary text-sidebar-primary-foreground mb-3">
        <TrendingUp className="w-4 h-4" />
      </div>

      {/* Icon-only nav */}
      <nav className="flex-1 flex flex-col gap-1 items-center w-full px-2">
        {navItems.map((item) => (
          <CollapsedNavIcon key={item.href + item.label} item={item} />
        ))}
      </nav>

      {/* Sign-out avatar button */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            className="mt-2 hover:opacity-80 transition-opacity"
            title="Account"
            data-testid="button-user-menu-collapsed"
          >
            <Avatar className="w-8 h-8">
              <AvatarFallback className="text-xs bg-sidebar-primary text-sidebar-primary-foreground">
                {initials}
              </AvatarFallback>
            </Avatar>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={signOut} data-testid="button-logout-collapsed">
            <LogOut className="w-4 h-4 mr-2" />
            Sign Out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

// ── Bottom navigation bar (mobile <768px) ───────────────────────────────────

function BottomNav() {
  const { user, signOut } = useAuth();
  const initials = getInitials(user);
  const [location] = useLocation();

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-card border-t border-border">
      <div className="flex items-stretch justify-around h-16">
        {bottomNavItems.map(({ href, label, icon: Icon }) => {
          const isActive =
            href === "/" ? location === "/" : location.startsWith(href.split("?")[0]);
          return (
            <Link key={href} href={href} className="flex-1">
              <div
                className={cn(
                  "flex flex-col items-center justify-center gap-1 h-full transition-colors",
                  isActive ? "text-primary" : "text-muted-foreground"
                )}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium">{label}</span>
              </div>
            </Link>
          );
        })}

        {/* Profile / sign-out */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex-1 flex flex-col items-center justify-center gap-1 text-muted-foreground hover:text-foreground transition-colors">
              <Avatar className="w-6 h-6">
                <AvatarFallback className="text-[10px] bg-primary text-primary-foreground">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <span className="text-[10px] font-medium">Profile</span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="top" className="w-48 mb-2">
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={signOut}>
              <LogOut className="w-4 h-4 mr-2" />
              Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </nav>
  );
}

// ── Root Layout ──────────────────────────────────────────────────────────────

export default function Layout({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Tablet: icon-only sidebar (md → lg) */}
      <aside className="hidden md:flex lg:hidden w-16 shrink-0 flex-col border-r border-sidebar-border">
        <CollapsedSidebar />
      </aside>

      {/* Desktop: full sidebar (lg+) — unchanged */}
      <aside className="hidden lg:flex w-60 shrink-0 flex-col border-r border-sidebar-border">
        <Sidebar />
      </aside>

      {/* Mobile: full-screen overlay sidebar (< md) */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <aside className="absolute left-0 top-0 bottom-0 w-72 flex flex-col shadow-xl">
            <Sidebar onClose={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Mobile header (< md) */}
        <header className="md:hidden flex items-center gap-3 px-4 py-3 border-b border-border bg-card shrink-0">
          <button
            onClick={() => setMobileOpen(true)}
            className="p-1 -ml-1"
            data-testid="button-menu"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5 text-muted-foreground" />
          </button>
          <div className="flex items-center gap-2">
            <div className="flex items-center justify-center w-6 h-6 rounded-md bg-primary text-primary-foreground">
              <TrendingUp className="w-3.5 h-3.5" />
            </div>
            <span className="font-semibold text-sm">AssetVault</span>
          </div>
        </header>

        {/* Scrollable page content — add bottom padding on mobile for bottom nav */}
        <main className="flex-1 overflow-y-auto pb-16 md:pb-0">
          {children}
        </main>
      </div>

      {/* Mobile bottom nav (< md) */}
      <BottomNav />
    </div>
  );
}
