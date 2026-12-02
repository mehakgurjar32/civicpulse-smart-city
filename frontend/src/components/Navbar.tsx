"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Building2,
  Compass,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  PlusCircle,
  ShieldCheck,
  User as UserIcon,
  X
} from "lucide-react";
import { useTheme } from "./ThemeProvider";
import { useAuth } from "./AuthProvider";
import { api } from "@/lib/api";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme, mounted } = useTheme();
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!user) {
      setUnreadCount(0);
      return;
    }
    let active = true;
    api
      .listNotifications()
      .then((list) => {
        if (active) setUnreadCount(list.filter((n) => !n.isRead).length);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user, pathname]);

  const handleLogout = async () => {
    await logout();
    router.push("/");
  };

  const navLinks = [
    { href: "/", label: "Home", icon: Compass, show: true },
    { href: "/map", label: "Community Map", icon: MapPin, show: true },
    {
      href: "/citizen",
      label: "Citizen Portal",
      icon: LayoutDashboard,
      show: !user || user.role === "citizen"
    },
    {
      href: "/citizen/report",
      label: "Report Issue",
      icon: PlusCircle,
      show: user?.role === "citizen"
    },
    {
      href: "/admin",
      label: "Municipal Dashboard",
      icon: ShieldCheck,
      show: user?.role === "officer" || user?.role === "admin"
    }
  ].filter((l) => l.show);

  return (
    <header
      className="sticky top-0 z-40 border-b backdrop-blur-md transition-colors duration-200"
      style={{
        backgroundColor: "color-mix(in srgb, var(--bg-card) 88%, transparent)",
        borderColor: "var(--border-subtle)"
      }}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5 group">
          <span
            className="flex h-10 w-10 items-center justify-center rounded-2xl shadow-sm transition-transform group-hover:scale-105"
            style={{
              background: "linear-gradient(135deg, #4169A1 0%, #718FC5 100%)",
              color: "#FFFFFF"
            }}
          >
            <Building2 className="h-5 w-5" />
          </span>
          <div className="leading-tight">
            <span className="block text-lg font-bold tracking-tight text-aurora-text">
              CivicPulse
            </span>
            <span className="hidden text-[11px] font-medium text-aurora-muted sm:block">
              Gurugram Civic Intelligence
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1.5 md:flex" aria-label="Main navigation">
          {navLinks.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium transition-all ${
                  active
                    ? "text-white shadow-sm"
                    : "text-aurora-text hover:bg-aurora-secondary/70"
                }`}
                style={
                  active
                    ? { backgroundColor: "var(--accent-primary)" }
                    : undefined
                }
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "light" ? "Switch to Aurora Night dark mode" : "Switch to Aurora Breeze light mode"}
            title={theme === "light" ? "Switch to Aurora Night" : "Switch to Aurora Breeze"}
            className="flex h-10 w-10 items-center justify-center rounded-xl border text-base transition-all hover:scale-105"
            style={{
              backgroundColor: "var(--bg-secondary)",
              borderColor: "var(--border-subtle)"
            }}
          >
            <span aria-hidden="true">{mounted ? (theme === "light" ? "☀️" : "🌙") : "☀️"}</span>
          </button>

          {user && (
            <Link
              href="/notifications"
              aria-label={`Notifications (${unreadCount} unread)`}
              className="relative flex h-10 w-10 items-center justify-center rounded-xl border transition-all hover:scale-105"
              style={{
                backgroundColor: "var(--bg-secondary)",
                borderColor: "var(--border-subtle)"
              }}
            >
              <Bell className="h-4 w-4 text-aurora-text" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-500 px-1 text-[11px] font-bold text-white">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </Link>
          )}

          {user ? (
            <div className="hidden items-center gap-2 md:flex">
              <Link
                href="/profile"
                className="flex items-center gap-2 rounded-xl border px-3 py-1.5 text-sm font-medium text-aurora-text transition hover:opacity-90"
                style={{
                  backgroundColor: "var(--tint-lavender)",
                  borderColor: "var(--border-subtle)"
                }}
              >
                <UserIcon className="h-4 w-4 text-aurora-primary" />
                <span className="max-w-[110px] truncate">{user.fullName}</span>
                <span
                  className="rounded-lg px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide"
                  style={{
                    backgroundColor: "var(--bg-card)",
                    color: "var(--accent-primary)"
                  }}
                >
                  {user.role}
                </span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Sign out"
                className="flex h-10 items-center gap-1.5 rounded-xl border px-3 text-sm font-medium text-aurora-muted transition hover:text-aurora-text"
                style={{
                  backgroundColor: "var(--bg-card)",
                  borderColor: "var(--border-subtle)"
                }}
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden lg:inline">Sign Out</span>
              </button>
            </div>
          ) : (
            <div className="hidden items-center gap-2 md:flex">
              <Link
                href="/login"
                className="rounded-xl px-3.5 py-2 text-sm font-semibold text-aurora-primary transition hover:bg-aurora-secondary"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:opacity-95"
                style={{ backgroundColor: "var(--accent-primary)" }}
              >
                Get Started
              </Link>
            </div>
          )}

          {/* Mobile Hamburger */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileOpen}
            className="flex h-10 w-10 items-center justify-center rounded-xl border md:hidden"
            style={{
              backgroundColor: "var(--bg-secondary)",
              borderColor: "var(--border-subtle)"
            }}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="border-t px-4 py-4 md:hidden"
          style={{
            backgroundColor: "var(--bg-card)",
            borderColor: "var(--border-subtle)"
          }}
        >
          <div className="flex flex-col gap-2">
            {navLinks.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex min-h-[44px] items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                    active ? "text-white" : "text-aurora-text hover:bg-aurora-secondary"
                  }`}
                  style={active ? { backgroundColor: "var(--accent-primary)" } : undefined}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}

            <div className="my-1 border-t" style={{ borderColor: "var(--border-subtle)" }} />

            {user ? (
              <>
                <Link
                  href="/profile"
                  className="flex min-h-[44px] items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium text-aurora-text"
                  style={{ backgroundColor: "var(--tint-lavender)" }}
                >
                  <span className="flex items-center gap-2">
                    <UserIcon className="h-4 w-4" />
                    {user.fullName}
                  </span>
                  <span className="text-xs font-semibold uppercase text-aurora-primary">
                    {user.role}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-medium text-aurora-text"
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Link
                  href="/login"
                  className="flex min-h-[44px] items-center justify-center rounded-xl border text-sm font-semibold text-aurora-primary"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  className="flex min-h-[44px] items-center justify-center rounded-xl text-sm font-semibold text-white"
                  style={{ backgroundColor: "var(--accent-primary)" }}
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
