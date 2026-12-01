"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  Users,
  MapPin,
  Fish,
  Flag,
  Star,
  CheckCircle2,
  Clock,
  XCircle,
  ArrowRight,
  ShieldAlert,
  Loader2,
  AlertCircle,
  FileText,
} from "lucide-react";

interface AdminStats {
  users: number;
  spots: {
    total: number;
    approved: number;
    pending: number;
    rejected: number;
    changes_requested: number;
    hidden: number;
  };
  species: {
    total: number;
    active: number;
  };
  reviews: number;
  pendingReports: number;
  recentSpots: Array<{
    id: string;
    name: string;
    water_body_type: string;
    status: string;
    created_at: string;
    creator_name?: string;
  }>;
  auditLogs: Array<{
    id: string;
    actor_name: string;
    action: string;
    entity_type: string;
    details?: string;
    created_at: string;
  }>;
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const pathname = usePathname();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadStats() {
      try {
        setLoading(true);
        const res = await fetch("/api/admin/stats");
        if (!res.ok) {
          if (res.status === 403 || res.status === 401) {
            router.push(`/login?redirect=${pathname}`);
            return;
          }
          throw new Error("Failed to load admin statistics");
        }
        const data = await res.json();
        setStats(data);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    loadStats();
  }, [router]);

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 text-teal-600 animate-spin" />
        <p className="text-xs text-slate-500">Loading system metrics...</p>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="py-12 text-center flex flex-col items-center gap-3">
        <AlertCircle className="w-10 h-10 text-rose-500" />
        <p className="text-sm text-slate-600">{error || "Access Denied"}</p>
        <Link
          href={`/login?redirect=${pathname}`}
          className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold"
        >
          Sign in as Administrator
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Title */}
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
          Platform Overview & Moderation
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Real-time metrics of crowdsourced fishing spots, species records, and active reports across India.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Pending spots alert card */}
        <Link
          href="/bagde/spots?status=pending"
          className="p-5 rounded-2xl bg-amber-50 border border-amber-600/50 hover:border-amber-500 shadow-lg flex flex-col justify-between group transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-amber-600 uppercase tracking-wider">
              Pending Review
            </span>
            <Clock className="w-5 h-5 text-amber-600 group-hover:scale-110 transition-transform" />
          </div>
          <div className="mt-3">
            <span className="text-3xl font-black text-amber-700">{stats.spots.pending}</span>
            <p className="text-[11px] text-amber-700 mt-0.5 flex items-center gap-1 font-medium">
              <span>Awaiting verification</span>
              <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
            </p>
          </div>
        </Link>

        {/* Approved Live Spots */}
        <Link
          href="/bagde/spots?status=approved"
          className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-teal-300 shadow-lg flex flex-col justify-between group transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-teal-600 uppercase tracking-wider">
              Live Approved Spots
            </span>
            <CheckCircle2 className="w-5 h-5 text-teal-600 group-hover:scale-110 transition-transform" />
          </div>
          <div className="mt-3">
            <span className="text-3xl font-black text-slate-900">{stats.spots.approved}</span>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Out of {stats.spots.total} total submissions
            </p>
          </div>
        </Link>

        {/* Species Master */}
        <Link
          href="/bagde/species"
          className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-teal-600 shadow-lg flex flex-col justify-between group transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-teal-600 uppercase tracking-wider">
              Species Database
            </span>
            <Fish className="w-5 h-5 text-teal-600 group-hover:scale-110 transition-transform" />
          </div>
          <div className="mt-3">
            <span className="text-3xl font-black text-slate-900">{stats.species.total}</span>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {stats.species.active} active native species
            </p>
          </div>
        </Link>

        {/* Registered Users */}
        <Link
          href="/bagde/users"
          className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-teal-600 shadow-lg flex flex-col justify-between group transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-teal-600 uppercase tracking-wider">
              Registered Anglers
            </span>
            <Users className="w-5 h-5 text-teal-600 group-hover:scale-110 transition-transform" />
          </div>
          <div className="mt-3">
            <span className="text-3xl font-black text-slate-900">{stats.users}</span>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {stats.reviews} verified reviews posted
            </p>
          </div>
        </Link>
      </div>

      {/* Main Sections: Recent Spot Submissions + Audit Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Spots Submissions */}
        <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-md flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-teal-600" />
              Recent Spot Submissions
            </h2>
            <Link
              href="/bagde/spots"
              className="text-xs font-semibold text-teal-600 hover:text-teal-700"
            >
              <span className="inline-flex items-center gap-1">View All ({stats.spots.total}) <ArrowRight className="w-3.5 h-3.5" /></span>
            </Link>
          </div>

          <div className="divide-y divide-slate-200">
            {stats.recentSpots.map((spot) => (
              <div
                key={spot.id}
                className="py-3 flex items-center justify-between gap-3 first:pt-0 last:pb-0"
              >
                <div className="flex flex-col min-w-0">
                  <span className="font-bold text-xs text-slate-900 truncate">{spot.name}</span>
                  <span className="text-[11px] text-slate-500">
                    {spot.water_body_type} • by @{spot.creator_name || "angler"}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full capitalize ${
                      spot.status === "approved"
                        ? "bg-teal-50 text-teal-700"
                        : spot.status === "pending"
                        ? "bg-amber-50 text-amber-700"
                        : "bg-rose-100 text-rose-600"
                    }`}
                  >
                    {spot.status}
                  </span>
                  <Link
                    href={`/admin/spots`}
                    className="p-1 rounded-lg text-slate-500 hover:text-slate-900"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Audit Log */}
        <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-md flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <FileText className="w-4 h-4 text-teal-600" />
              Recent Administrative Audit Events
            </h2>
            <Link
              href="/bagde/audit"
              className="text-xs font-semibold text-teal-600 hover:text-teal-700"
            >
              <span className="inline-flex items-center gap-1">Full Log <ArrowRight className="w-3.5 h-3.5" /></span>
            </Link>
          </div>

          <div className="divide-y divide-slate-200">
            {stats.auditLogs.map((log) => (
              <div
                key={log.id}
                className="py-3 flex items-start justify-between gap-3 first:pt-0 last:pb-0 text-xs"
              >
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-teal-700 text-[11px]">{log.action}</span>
                    <span className="text-[10px] text-slate-500">by {log.actor_name}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">
                    {log.details || `Entity: ${log.entity_type} #${log.id}`}
                  </p>
                </div>

                <span className="text-[10px] text-slate-500 shrink-0">
                  {new Date(log.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
