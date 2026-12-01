"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, Fish, Plus, Bookmark, User } from "lucide-react";

export default function BottomNav() {
  const pathname = usePathname();
  const [username, setUsername] = useState<string | null>(null);

  useEffect(() => {
    async function checkAuth() {
      try {
        const res = await fetch("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          if (data.user) {
            setUsername(data.user.username);
          }
        }
      } catch {
        // guest
      }
    }
    checkAuth();
  }, [pathname]);

  const items = [
    { href: "/", label: "Map", icon: Compass },
    { href: "/fish", label: "Species", icon: Fish },
    { href: "/add-spot", label: "Add Spot", icon: Plus, isAction: true },
    { href: "/my-spots", label: "My Spots", icon: Bookmark },
    { href: username ? `/profile/${username}` : "/login", label: username ? "Profile" : "Account", icon: User },
  ];

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-lg border-t border-slate-200 px-3 py-1.5 flex items-center justify-around shadow-lg safe-area-pb">
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = pathname === item.href || (item.href === "/" && pathname === "/map");

        if (item.isAction) {
          return (
            <Link
              key={item.href}
              href={item.href}
              className="flex flex-col items-center -mt-5 group"
            >
              <div className="w-13 h-13 rounded-full bg-teal-700 text-white flex items-center justify-center shadow-lg border-4 border-white group-hover:scale-105 transition-transform">
                <Plus className="w-6 h-6 stroke-[2.5]" />
              </div>
              <span className="text-[10px] font-semibold text-teal-600 mt-0.5">
                {item.label}
              </span>
            </Link>
          );
        }

        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex flex-col items-center justify-center py-1 px-2 rounded-lg transition-colors ${
              isActive ? "text-teal-600 font-semibold" : "text-slate-500 hover:text-slate-700"
            }`}
          >
            <Icon className="w-5 h-5 mb-0.5" />
            <span className="text-[10px]">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
