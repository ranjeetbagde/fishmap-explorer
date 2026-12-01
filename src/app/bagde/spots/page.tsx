"use client";

import React, { useState, useEffect, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  MapPin,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  Eye,
  Search,
  Filter,
  Loader2,
  Check,
  X,
  ExternalLink,
  Fish,
  User,
  Calendar,
  Save,
} from "lucide-react";

interface AdminSpot {
  id: string;
  slug: string;
  name: string;
  description?: string;
  water_body_type: string;
  latitude: number;
  longitude: number;
  state?: string;
  district?: string;
  status: "pending" | "approved" | "rejected" | "changes_requested" | "hidden";
  created_by?: string;
  creator_name?: string;
  creator_username?: string;
  creator_score?: number;
  cover_image_url?: string;
  images: string[];
  rejection_reason?: string;
  admin_note?: string;
  created_at: string;
  species?: Array<{
    species_id: string;
    common_name: string;
    scientific_name: string;
  }>;
}

function SpotsModerationContent() {
  const searchParams = useSearchParams();
  const initialStatus = searchParams.get("status") || "all";

  const [spots, setSpots] = useState<AdminSpot[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [searchQuery, setSearchQuery] = useState("");

  // Review modal
  const [selectedSpot, setSelectedSpot] = useState<AdminSpot | null>(null);
  const [actionReason, setActionReason] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [editCoords, setEditCoords] = useState<{ lat: number; lng: number }>({ lat: 0, lng: 0 });

  const fetchSpots = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (searchQuery.trim()) params.set("search", searchQuery.trim());

      const res = await fetch(`/api/admin/spots?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setSpots(data.spots || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, searchQuery]);

  useEffect(() => {
    fetchSpots();
  }, [fetchSpots]);

  const openReviewModal = (spot: AdminSpot) => {
    setSelectedSpot(spot);
    setActionReason(spot.rejection_reason || spot.admin_note || "");
    setEditCoords({ lat: spot.latitude, lng: spot.longitude });
  };

  const handleAction = async (action: "approve" | "reject" | "request_changes" | "hide" | "restore") => {
    if (!selectedSpot) return;
    try {
      setActionLoading(true);
      const payload: any = {
        spotId: selectedSpot.id,
        action,
        rejectionReason: action === "reject" ? actionReason : undefined,
        adminNote: action === "request_changes" ? actionReason : undefined,
      };

      if (editCoords.lat !== selectedSpot.latitude || editCoords.lng !== selectedSpot.longitude) {
        payload.editData = {
          latitude: editCoords.lat,
          longitude: editCoords.lng,
        };
      }

      const res = await fetch("/api/admin/spots", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Action failed");
      }

      setSelectedSpot(null);
      fetchSpots();
    } catch (err: any) {
      alert(err.message || "Failed to complete review action");
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Fishing Spots Moderation
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Review submitted locations, verify coordinates, validate water categories, and publish to the live map.
          </p>
        </div>

        {/* Status filters */}
        <div className="flex items-center gap-1.5 overflow-x-auto text-xs">
          {["all", "pending", "approved", "rejected", "changes_requested"].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl font-semibold capitalize transition-colors ${
                statusFilter === st
                  ? "bg-teal-700 text-white"
                  : "bg-white border border-slate-200 text-slate-500 hover:text-slate-900"
              }`}
            >
              {st.replace("_", " ")}
            </button>
          ))}
        </div>
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-500" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search by spot name, submitter, district..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 placeholder-slate-500 focus:outline-none focus:border-teal-300"
        />
      </div>

      {/* Table */}
      {loading ? (
        <div className="py-24 flex flex-col items-center justify-center gap-2">
          <Loader2 className="w-8 h-8 text-teal-600 animate-spin" />
          <p className="text-xs text-slate-500">Loading spots queue...</p>
        </div>
      ) : spots.length === 0 ? (
        <div className="py-16 text-center text-xs text-slate-500">
          No fishing spots matching this filter.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-md">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100/60 text-slate-500 uppercase tracking-wider text-[10px] font-bold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Spot Name</th>
                  <th className="px-4 py-3">Water Body</th>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3">Submitted By</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {spots.map((spot) => (
                  <tr key={spot.id} className="hover:bg-slate-100/30 transition-colors">
                    <td className="px-4 py-3 font-bold text-slate-900 max-w-xs truncate">
                      {spot.name}
                    </td>
                    <td className="px-4 py-3 text-teal-600 font-medium">
                      {spot.water_body_type}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {[spot.district, spot.state].filter(Boolean).join(", ") || "India"}
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      @{spot.creator_username || "angler"}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold capitalize ${
                          spot.status === "approved"
                            ? "bg-teal-50 text-teal-700 border border-teal-200"
                            : spot.status === "pending"
                            ? "bg-amber-50 text-amber-700 border border-amber-200"
                            : "bg-rose-100 text-rose-600 border border-rose-200"
                        }`}
                      >
                        {spot.status.replace("_", " ")}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-500 text-[11px]">
                      {new Date(spot.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => openReviewModal(spot)}
                        className="px-3 py-1 rounded-lg bg-teal-700/20 hover:bg-teal-700 border border-teal-200 text-teal-700 hover:text-white font-semibold transition-colors"
                      >
                        Moderate
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Moderation Details Modal */}
      {selectedSpot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 shadow-lg relative flex flex-col gap-4 text-xs">
            <button
              onClick={() => setSelectedSpot(null)}
              className="absolute top-4 right-4 p-1 text-slate-500 hover:text-slate-900"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2">
              <span className="p-1 rounded-lg bg-teal-50 text-teal-600">
                <MapPin className="w-4 h-4" />
              </span>
              <h2 className="text-lg font-bold text-slate-900">Moderate Spot Submission</h2>
            </div>

            {/* Submission preview */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-100/60 p-4 rounded-2xl border border-slate-200/80">
              <div className="flex flex-col gap-1.5">
                <span className="text-[10px] text-slate-500 uppercase font-semibold">
                  Spot Title
                </span>
                <span className="text-sm font-bold text-slate-900">{selectedSpot.name}</span>
                <span className="text-teal-600 font-medium">
                  {selectedSpot.water_body_type} • {[selectedSpot.district, selectedSpot.state].filter(Boolean).join(", ")}
                </span>
                <p className="text-slate-600 mt-2 leading-relaxed">
                  {selectedSpot.description || "No description provided."}
                </p>
              </div>

              <div>
                <img
                  src={
                    selectedSpot.cover_image_url ||
                    "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=400&q=80"
                  }
                  alt={selectedSpot.name}
                  className="w-full h-36 rounded-xl object-cover border border-slate-200"
                />
              </div>
            </div>

            {/* Coordinates check / tweak */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Latitude
                </label>
                <input
                  type="number"
                  step="0.0001"
                  value={editCoords.lat}
                  onChange={(e) => setEditCoords({ ...editCoords, lat: parseFloat(e.target.value) })}
                  className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Longitude
                </label>
                <input
                  type="number"
                  step="0.0001"
                  value={editCoords.lng}
                  onChange={(e) => setEditCoords({ ...editCoords, lng: parseFloat(e.target.value) })}
                  className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-mono"
                />
              </div>
            </div>

            {/* Selected Species */}
            {selectedSpot.species && selectedSpot.species.length > 0 && (
              <div>
                <span className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Selected Species ({selectedSpot.species.length}):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {selectedSpot.species.map((sp) => (
                    <span
                      key={sp.species_id}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-teal-700 text-[11px]"
                    >
                      <Fish className="w-3 h-3 text-teal-600 shrink-0" /> {sp.common_name} ({sp.scientific_name})
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Admin Reason / Notes */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Moderator Note / Rejection Reason (visible to submitter if rejected or changes requested)
              </label>
              <textarea
                rows={2}
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder="e.g. Please clarify exact access point, or Spot coordinates verified."
                className="w-full bg-slate-100 border border-slate-200 rounded-xl p-3 text-slate-900 placeholder-slate-500 focus:outline-none focus:border-teal-300 resize-none"
              />
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => handleAction("reject")}
                  className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 font-bold transition-colors"
                >
                  Reject Spot
                </button>
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => handleAction("request_changes")}
                  className="px-4 py-2 rounded-xl bg-teal-50 hover:bg-teal-800 border border-teal-200 text-teal-700 font-bold transition-colors"
                >
                  Request Changes
                </button>
              </div>

              <button
                type="button"
                disabled={actionLoading}
                onClick={() => handleAction("approve")}
                className="px-6 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold shadow-lg flex items-center gap-1.5 transition-all"
              >
                {actionLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                <span>Approve & Make Live (+25 pts)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminSpotsPage() {
  return (
    <Suspense fallback={<div className="py-24 text-center text-teal-600">Loading queue...</div>}>
      <SpotsModerationContent />
    </Suspense>
  );
}
