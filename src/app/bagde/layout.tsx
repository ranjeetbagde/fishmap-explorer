import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import Navbar from "@/components/Navbar";
import { getCurrentUser } from "@/lib/auth";
import {
  ShieldAlert,
  MapPin,
  Fish,
  Flag,
  Users,
  FileText,
  BarChart3,
  ExternalLink,
} from "lucide-react";

import FishMapLogo from "@/components/FishMapLogo";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Server-side gate: only admins and moderators may open any /bagde page.
  // The admin API routes enforce requireAdmin() too; this keeps logged-out
  // and non-admin users from even seeing the admin shell.
  const user = await getCurrentUser();
  if (!user || (user.role !== "admin" && user.role !== "moderator")) {
    redirect("/login");
  }

  const adminNav = [
    { href: "/bagde", label: "Overview", icon: BarChart3 },
    { href: "/bagde/spots", label: "Spots Moderation", icon: MapPin },
    { href: "/bagde/species", label: "Species Master", icon: Fish },
    { href: "/bagde/reports", label: "User Reports", icon: Flag },
    { href: "/bagde/users", label: "Anglers & Users", icon: Users },
    { href: "/bagde/audit", label: "Audit Logs", icon: FileText },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col pb-16">
      <Navbar />

      {/* Admin Subheader Navigation */}
      <div className="bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-2.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Link href="/bagde" className="hover:opacity-90 transition-opacity">
              <FishMapLogo size="sm" />
            </Link>
            <div className="flex items-center gap-1.5 pl-2 border-l border-slate-200">
              <span className="p-1 rounded-lg bg-amber-50 text-amber-600 border border-amber-200">
                <ShieldAlert className="w-3.5 h-3.5" />
              </span>
              <span className="font-bold text-xs uppercase tracking-wider text-amber-700">
                Admin Panel
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 overflow-x-auto text-xs font-semibold">
            {adminNav.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl hover:bg-slate-100 text-slate-600 hover:text-slate-900 transition-colors shrink-0"
                >
                  <Icon className="w-3.5 h-3.5 text-teal-600" />
                  <span>{item.label}</span>
                </Link>
              );
            })}

            <Link
              href="/"
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100/80 hover:bg-slate-100 text-slate-600 hover:text-slate-900 transition-colors ml-2 shrink-0"
            >
              <span>Public Map</span>
              <ExternalLink className="w-3 h-3 text-slate-500" />
            </Link>
          </div>
        </div>
      </div>

      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {children}
      </div>
    </div>
  );
}
