"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import FishMapLogo from "./FishMapLogo";
import {
  MapPin,
  Fish,
  PlusCircle,
  Bookmark,
  User,
  ShieldAlert,
  LogOut,
  Menu,
  X,
  Compass,
  Award,
  ChevronDown,
} from "lucide-react";

interface UserSession {
  id: string;
  username: string;
  email: string;
  fullName: string;
  role: "user" | "admin" | "moderator";
  avatarUrl?: string;
  score: number;
  rankBadge: string;
}

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<UserSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);

  useEffect(() => {
    async function checkAuth() {
      try {
        const res = await fetch("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          setUser(data.user);
        }
      } catch {
        // guest mode
      } finally {
        setLoading(false);
      }
    }
    checkAuth();
  }, [pathname]);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setUser(null);
      setUserDropdownOpen(false);
      router.push("/login");
      router.refresh();
    } catch (err) {
      console.error("Logout error:", err);
    }
  };

  const navLinks = [
    { href: "/", label: "Interactive Map", icon: Compass },
    { href: "/fish", label: "Fish Species", icon: Fish },
    { href: "/add-spot", label: "Add Spot", icon: PlusCircle, highlight: true },
    { href: "/my-spots", label: "My Spots", icon: Bookmark, authRequired: true },
  ];

  return (
    <header className="sticky top-0 z-50 w-full bg-white/95 backdrop-blur-md border-b border-slate-200 text-slate-900 transition-all shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 md:h-16">
          {/* Brand Logo & Name — clean logo on its own: no pill container,
              just the wordmark. */}
          <Link
            href="/"
            className="flex items-center gap-2.5 group focus:outline-none focus:ring-2 focus:ring-teal-600 rounded-xl p-0.5"
          >
            <FishMapLogo size="md" withContainer={false} priority={true} />
          </Link>

          {/* Desktop Nav Links */}
          <nav className="hidden md:flex items-center gap-1">
            {navLinks.map((link) => {
              if (link.authRequired && !user && !loading) return null;
              const Icon = link.icon;
              const isActive = pathname === link.href;

              if (link.highlight) {
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-sm font-semibold bg-teal-700 hover:bg-teal-800 text-white shadow-md transition-all ml-2"
                  >
                    <Icon className="w-4 h-4" />
                    <span>{link.label}</span>
                  </Link>
                );
              }

              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? "text-teal-600 bg-slate-100"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/60"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Area: Contributor Score + User Dropdown / Auth */}
          <div className="hidden md:flex items-center gap-3">
            {loading ? (
              <div className="w-24 h-8 bg-slate-100 animate-pulse rounded-full" />
            ) : user ? (
              <div className="flex items-center gap-3">
                {/* Contributor Pill */}
                <Link
                  href={`/profile/${user.username}`}
                  className="flex items-center gap-1.5 bg-slate-100/80 hover:bg-slate-100 border border-slate-200 rounded-full px-3 py-1 text-xs transition-colors"
                  title="Your FishMap Contributor Score"
                >
                  <Award className="w-3.5 h-3.5 text-amber-600" />
                  <span className="font-bold text-amber-700">{user.score}</span>
                  <span className="text-slate-500 text-[11px] font-medium hidden lg:inline">
                    • {user.rankBadge}
                  </span>
                </Link>

                {/* User Dropdown */}
                <div className="relative">
                  <button
                    onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                    className="flex items-center gap-2 p-1.5 rounded-full hover:bg-slate-100 transition-colors focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    {user.avatarUrl ? (
                      <img
                        src={user.avatarUrl}
                        alt={user.fullName}
                        className="w-8 h-8 rounded-full object-cover border border-teal-300"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-teal-700 text-white font-bold flex items-center justify-center text-xs">
                        {user.fullName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <span className="text-sm font-medium text-slate-700 max-w-[100px] truncate hidden xl:inline">
                      {user.username}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                  </button>

                  {userDropdownOpen && (
                    <div
                      className="absolute right-0 mt-2 w-56 rounded-xl bg-white border border-slate-200 shadow-md py-2 z-50 text-sm"
                      onClick={() => setUserDropdownOpen(false)}
                    >
                      <div className="px-4 py-2 border-b border-slate-200">
                        <p className="font-semibold text-slate-900">{user.fullName}</p>
                        <p className="text-xs text-slate-500 truncate">@{user.username}</p>
                        <div className="mt-1 flex items-center gap-1 text-[11px] text-teal-600">
                          <span className="inline-block w-2 h-2 rounded-full bg-teal-400"></span>
                          <span>{user.rankBadge} ({user.score} pts)</span>
                        </div>
                      </div>

                      <Link
                        href={`/profile/${user.username}`}
                        className="flex items-center gap-2 px-4 py-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                      >
                        <User className="w-4 h-4 text-teal-600" />
                        <span>My Profile</span>
                      </Link>

                      <Link
                        href="/my-spots"
                        className="flex items-center gap-2 px-4 py-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                      >
                        <Bookmark className="w-4 h-4 text-teal-600" />
                        <span>My Submitted Spots</span>
                      </Link>

                      {user.role === "admin" && (
                        <Link
                          href="/bagde"
                          className="flex items-center gap-2 px-4 py-2 text-amber-700 hover:text-amber-800 hover:bg-amber-950/30 border-t border-b border-slate-200 transition-colors"
                        >
                          <ShieldAlert className="w-4 h-4 text-amber-600" />
                          <span className="font-semibold">Admin Portal</span>
                        </Link>
                      )}

                      <button
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2 px-4 py-2 text-rose-600 hover:text-rose-600 hover:bg-rose-50 text-left transition-colors"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  className="px-3.5 py-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  className="px-3.5 py-1.5 text-sm font-semibold bg-teal-700 hover:bg-teal-800 text-white rounded-lg shadow-sm transition-colors"
                >
                  Join Community
                </Link>
              </div>
            )}
          </div>

          {/* Mobile menu button */}
          <div className="flex items-center gap-2 md:hidden">
            {user && (
              <Link
                href={`/profile/${user.username}`}
                className="flex items-center gap-1 bg-slate-100 border border-slate-200 rounded-full px-2.5 py-1 text-xs"
              >
                <Award className="w-3.5 h-3.5 text-amber-600" />
                <span className="font-bold text-amber-700">{user.score}</span>
              </Link>
            )}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 focus:outline-none"
              aria-label="Toggle Navigation Menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-b border-slate-200 px-4 pt-2 pb-6 space-y-2 shadow-lg">
          <Link
            href="/"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-base font-medium text-slate-700 hover:bg-slate-100"
          >
            <Compass className="w-5 h-5 text-teal-600" />
            <span>Interactive Map</span>
          </Link>
          <Link
            href="/fish"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-base font-medium text-slate-700 hover:bg-slate-100"
          >
            <Fish className="w-5 h-5 text-teal-600" />
            <span>Fish Species Database</span>
          </Link>
          <Link
            href="/add-spot"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-base font-semibold bg-teal-700 text-white"
          >
            <PlusCircle className="w-5 h-5" />
            <span>Add Fishing Spot</span>
          </Link>
          {user && (
            <Link
              href="/my-spots"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-base font-medium text-slate-700 hover:bg-slate-100"
            >
              <Bookmark className="w-5 h-5 text-amber-600" />
              <span>My Submitted Spots</span>
            </Link>
          )}

          {user && (
            <Link
              href={`/profile/${user.username}`}
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-base font-medium text-slate-700 hover:bg-slate-100"
            >
              <User className="w-5 h-5 text-teal-600" />
              <span>My Profile ({user.score} pts • {user.rankBadge})</span>
            </Link>
          )}

          {user?.role === "admin" && (
            <Link
              href="/bagde"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-base font-medium text-amber-700 bg-amber-50 border border-amber-200"
            >
              <ShieldAlert className="w-5 h-5 text-amber-600" />
              <span>Admin Management Portal</span>
            </Link>
          )}

          <div className="pt-3 border-t border-slate-200 flex flex-col gap-2">
            {user ? (
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleLogout();
                }}
                className="flex items-center justify-center gap-2 w-full py-2.5 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 font-medium"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-center py-2.5 rounded-lg bg-slate-100 text-slate-900 font-medium"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-center py-2.5 rounded-lg bg-teal-700 text-white font-semibold"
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
