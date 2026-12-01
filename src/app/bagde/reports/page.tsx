"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Flag,
  CheckCircle2,
  XCircle,
  Clock,
  Loader2,
  AlertCircle,
  User,
  ExternalLink,
} from "lucide-react";

interface AdminReport {
  id: string;
  target_type: string;
  target_id: string;
  reason_type: string;
  description?: string;
  status: "pending" | "resolved" | "dismissed";
  admin_notes?: string;
  created_at: string;
  reporter_username?: string;
  reporter_name?: string;
}

export default function AdminReportsPage() {
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchReports = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/admin/reports?status=${statusFilter}`);
      if (res.ok) {
        const data = await res.json();
        setReports(data.reports || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const handleUpdateStatus = async (reportId: string, status: "resolved" | "dismissed") => {
    try {
      setUpdatingId(reportId);
      const res = await fetch("/api/admin/reports", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportId,
          status,
          adminNotes: `Handled by moderator on ${new Date().toLocaleDateString()}`,
        }),
      });

      if (!res.ok) throw new Error("Update failed");
      fetchReports();
    } catch (err: any) {
      alert(err.message || "Failed to update report");
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            User Reports & Content Moderation
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Review reported fishing spots, inaccurate species tags, and inappropriate content submitted by the community.
          </p>
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          {["all", "pending", "resolved", "dismissed"].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl font-semibold capitalize transition-colors ${
                statusFilter === st
                  ? "bg-teal-700 text-white"
                  : "bg-white border border-slate-200 text-slate-500 hover:text-slate-900"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="py-24 flex flex-col items-center justify-center gap-2">
          <Loader2 className="w-8 h-8 text-teal-600 animate-spin" />
          <p className="text-xs text-slate-500">Loading reports...</p>
        </div>
      ) : reports.length === 0 ? (
        <div className="py-16 text-center text-xs text-slate-500 bg-white/50 rounded-3xl border border-slate-200">
          No reports matching this filter. Moderation queue is clean!
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {reports.map((rep) => (
            <div
              key={rep.id}
              className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-lg"
            >
              <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="p-1 rounded-md bg-rose-100 text-rose-600">
                    <Flag className="w-3.5 h-3.5" />
                  </span>
                  <span className="font-bold text-xs text-slate-900 uppercase tracking-wider">
                    {rep.reason_type.replace("_", " ")}
                  </span>
                  <span className="text-[10px] bg-slate-100 px-2 py-0.5 rounded-md text-slate-600">
                    Target: {rep.target_type} #{rep.target_id.slice(0, 12)}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full capitalize ${
                      rep.status === "pending"
                        ? "bg-amber-50 text-amber-700"
                        : rep.status === "resolved"
                        ? "bg-teal-50 text-teal-700"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {rep.status}
                  </span>
                </div>

                {rep.description && (
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed bg-slate-100/40 p-2.5 rounded-xl border border-slate-200">
                    {rep.description}
                  </p>
                )}

                <div className="flex items-center gap-3 text-[11px] text-slate-500 mt-1">
                  <span>Reported by: @{rep.reporter_username || "community"}</span>
                  <span>•</span>
                  <span>{new Date(rep.created_at).toLocaleString()}</span>
                </div>
              </div>

              {rep.status === "pending" && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleUpdateStatus(rep.id, "dismissed")}
                    disabled={updatingId === rep.id}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-semibold"
                  >
                    Dismiss
                  </button>
                  <button
                    onClick={() => handleUpdateStatus(rep.id, "resolved")}
                    disabled={updatingId === rep.id}
                    className="px-4 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-md"
                  >
                    {updatingId === rep.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      "Resolve"
                    )}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
