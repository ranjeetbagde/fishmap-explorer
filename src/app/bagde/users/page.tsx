"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Users,
  Search,
  Shield,
  Award,
  Bookmark,
  Star,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Ban,
  UserX,
  UserCheck,
} from "lucide-react";

interface AdminUserItem {
  id: string;
  username: string;
  email: string;
  full_name: string;
  avatar_url?: string;
  role: string;
  score: number;
  rank_badge: string;
  status: "active" | "suspended" | "banned";
  created_at: string;
  spots_count: number;
  reviews_count: number;
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (search.trim()) params.set("search", search.trim());

      const res = await fetch(`/api/admin/users?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setUsers(data.users || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleUpdateStatus = async (userId: string, newStatus: "active" | "suspended" | "banned") => {
    try {
      setActionLoadingId(userId);
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, status: newStatus }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to update user");
      }

      fetchUsers();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Registered Anglers & Community Management
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Audit angler contributor scores, verify rank badges, and enforce community safety.
          </p>
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          {["all", "active", "suspended", "banned"].map((st) => (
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

      {/* Search Input */}
      <div className="relative">
        <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-500" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by username, full name, or email..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 placeholder-slate-500 focus:outline-none focus:border-teal-300"
        />
      </div>

      {/* Users Table */}
      {loading ? (
        <div className="py-24 flex flex-col items-center justify-center gap-2">
          <Loader2 className="w-8 h-8 text-teal-600 animate-spin" />
          <p className="text-xs text-slate-500">Loading user database...</p>
        </div>
      ) : users.length === 0 ? (
        <div className="py-16 text-center text-xs text-slate-500">
          No anglers found matching this query.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-md">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100/60 text-slate-500 uppercase tracking-wider text-[10px] font-bold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Angler</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Score & Rank</th>
                  <th className="px-4 py-3">Spots Submitted</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-4 py-3 text-right">Moderation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-100/30 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        {u.avatar_url ? (
                          <img
                            src={u.avatar_url}
                            alt={u.full_name}
                            className="w-8 h-8 rounded-full object-cover border border-slate-200"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-teal-700 text-white font-bold flex items-center justify-center text-xs">
                            {u.full_name.charAt(0)}
                          </div>
                        )}
                        <div className="flex flex-col min-w-0">
                          <span className="font-bold text-slate-900 truncate">{u.full_name}</span>
                          <span className="text-[11px] text-slate-500 truncate">@{u.username}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          u.role === "admin"
                            ? "bg-amber-50 text-amber-700 border border-amber-200"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col">
                        <span className="font-bold text-amber-700 flex items-center gap-1">
                          <Award className="w-3.5 h-3.5 text-amber-600" />
                          {u.score} pts
                        </span>
                        <span className="text-[10px] text-teal-600">{u.rank_badge}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600 font-semibold">
                      {u.spots_count} spots
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold capitalize ${
                          u.status === "active"
                            ? "bg-teal-50 text-teal-700"
                            : u.status === "suspended"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-rose-100 text-rose-600"
                        }`}
                      >
                        {u.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-500 text-[11px]">
                      {new Date(u.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {u.role !== "admin" && (
                        <div className="flex items-center justify-end gap-1.5">
                          {u.status === "active" ? (
                            <>
                              <button
                                onClick={() => handleUpdateStatus(u.id, "suspended")}
                                disabled={actionLoadingId === u.id}
                                className="p-1 rounded-lg hover:bg-amber-50 text-amber-600"
                                title="Suspend Account"
                              >
                                <UserX className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleUpdateStatus(u.id, "banned")}
                                disabled={actionLoadingId === u.id}
                                className="p-1 rounded-lg hover:bg-rose-50 text-rose-600"
                                title="Ban Account"
                              >
                                <Ban className="w-4 h-4" />
                              </button>
                            </>
                          ) : (
                            <button
                              onClick={() => handleUpdateStatus(u.id, "active")}
                              disabled={actionLoadingId === u.id}
                              className="px-2.5 py-1 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-semibold"
                            >
                              Reactivate
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
