"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";
import BottomNav from "@/components/BottomNav";
import {
  Bookmark,
  CheckCircle2,
  Clock,
  XCircle,
  AlertTriangle,
  MapPin,
  Calendar,
  PlusCircle,
  Eye,
  Loader2,
  Fish,
  Pencil,
} from "lucide-react";

interface UserSpotItem {
  id: string;
  slug: string;
  name: string;
  water_body_type: string;
  latitude: number;
  longitude: number;
  state?: string;
  district?: string;
  status: "approved" | "pending" | "rejected" | "changes_requested" | "hidden";
  cover_image_url?: string;
  rejection_reason?: string;
  admin_note?: string;
  created_at: string;
  approved_at?: string;
  species?: Array<{ species_id: string; common_name: string }>;
}

export default function MySpotsPage() {
  const router = useRouter();
  const [spots, setSpots] = useState<UserSpotItem[]>([]);
  const [counts, setCounts] = useState({
    all: 0,
    approved: 0,
    pending: 0,
    rejected: 0,
    changes_requested: 0,
  });
  const [activeTab, setActiveTab] = useState<string>("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadUserSpots() {
      try {
        setLoading(true);
        const res = await fetch(`/api/my-spots?status=${activeTab}`);
        if (!res.ok) {
          if (res.status === 401) {
            router.push("/login?redirect=/my-spots");
            return;
          }
          throw new Error("Failed to load spots");
        }
        const data = await res.json();
        setSpots(data.spots || []);
        if (data.counts) {
          setCounts(data.counts);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    loadUserSpots();
  }, [activeTab, router]);

  const tabs = [
    { id: "all", label: "All Spots", icon: null, iconClass: "", count: counts.all },
    { id: "approved", label: "Approved", icon: CheckCircle2, iconClass: "text-teal-600", count: counts.approved },
    { id: "pending", label: "Pending Review", icon: Clock, iconClass: "text-amber-600", count: counts.pending },
    { id: "rejected", label: "Rejected", icon: XCircle, iconClass: "text-rose-600", count: counts.rejected },
    { id: "changes_requested", label: "Changes Requested", icon: Pencil, iconClass: "text-slate-500", count: counts.changes_requested },
  ];

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "approved":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-teal-50 text-teal-700 border border-teal-300">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Approved & Live
          </span>
        );
      case "pending":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
            <Clock className="w-3.5 h-3.5" />
            Pending Review
          </span>
        );
      case "rejected":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-600 border border-rose-200">
            <XCircle className="w-3.5 h-3.5" />
            Rejected
          </span>
        );
      case "changes_requested":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-teal-100 text-teal-700 border border-teal-200">
            <AlertTriangle className="w-3.5 h-3.5" />
            Changes Requested
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-200 text-slate-600">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col pb-20">
      <Navbar />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-6">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-teal-600 text-xs font-bold uppercase tracking-wider">
              <Bookmark className="w-4 h-4" />
              <span>Contribution History</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              My Submitted Spots
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Review and track all fishing locations you have contributed to the Indian map.
            </p>
          </div>

          <Link
            href="/add-spot"
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-xs shadow-lg transition-all self-start sm:self-auto"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Add New Spot</span>
          </Link>
        </div>

        {/* Status Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-200 text-xs">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-semibold transition-all shrink-0 ${
                activeTab === tab.id
                  ? "bg-slate-100 text-slate-900 border border-slate-200 shadow-sm"
                  : "text-slate-500 hover:text-slate-700 hover:bg-white"
              }`}
            >
              {tab.icon && <tab.icon className={`w-3.5 h-3.5 ${tab.iconClass}`} />}
              <span>{tab.label}</span>
              <span
                className={`ml-1 text-[11px] px-1.5 py-0.2 rounded-full ${
                  activeTab === tab.id ? "bg-teal-700 text-white font-bold" : "bg-slate-100 text-slate-500"
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* Spots List */}
        {loading ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 text-teal-600 animate-spin" />
            <p className="text-xs text-slate-500">Loading your submissions...</p>
          </div>
        ) : spots.length === 0 ? (
          <div className="bg-white/60 border border-slate-200 rounded-3xl p-12 text-center flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center">
              <Bookmark className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900">No spots found in this category</h3>
            <p className="text-xs text-slate-500 max-w-sm">
              You haven&apos;t submitted any fishing spots matching this status filter yet.
            </p>
            <Link
              href="/add-spot"
              className="mt-2 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold"
            >
              Submit Your First Spot (+25 pts)
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {spots.map((spot) => (
              <div
                key={spot.id}
                className="bg-white/90 border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-lg flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between"
              >
                <div className="flex gap-4 items-center flex-1 min-w-0">
                  <img
                    src={
                      spot.cover_image_url ||
                      "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=300&q=80"
                    }
                    alt={spot.name}
                    className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl object-cover shrink-0 border border-slate-200"
                  />

                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-sm sm:text-base text-slate-900 truncate">
                        {spot.name}
                      </h3>
                      {getStatusBadge(spot.status)}
                    </div>

                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <MapPin className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                      <span className="truncate">
                        {[spot.district, spot.state].filter(Boolean).join(", ") || "India"}
                      </span>
                      <span>•</span>
                      <span className="text-teal-600 font-medium">{spot.water_body_type}</span>
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-1">
                      <Calendar className="w-3 h-3" />
                      <span>
                        Submitted on {new Date(spot.created_at).toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" })}
                      </span>
                    </div>

                    {/* Admin Feedback Box if rejected or changes requested */}
                    {spot.status === "rejected" && spot.rejection_reason && (
                      <div className="mt-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200/60 text-xs text-rose-600">
                        <strong>Admin Reason:</strong> {spot.rejection_reason}
                      </div>
                    )}

                    {spot.status === "changes_requested" && spot.admin_note && (
                      <div className="mt-2 p-2.5 rounded-xl bg-teal-50 border border-teal-200 text-xs text-teal-700">
                        <strong>Admin Note:</strong> {spot.admin_note}
                      </div>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 w-full sm:w-auto justify-end pt-2 sm:pt-0 border-t sm:border-0 border-slate-200">
                  {spot.status === "approved" ? (
                    <Link
                      href={`/spot/${spot.slug || spot.id}`}
                      className="flex items-center gap-1 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold shadow-md shadow-teal-600/20 transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>View Live Spot</span>
                    </Link>
                  ) : (
                    <div className="text-[11px] text-slate-500 italic">
                      {spot.status === "pending"
                        ? "Under review by admin"
                        : spot.status === "rejected"
                        ? "Kept in your history"
                        : "Waiting for update"}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
