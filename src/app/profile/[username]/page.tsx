"use client";

import React, { useState, useEffect, use } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import BottomNav from "@/components/BottomNav";
import ImageUploader from "@/components/ImageUploader";
import {
  Award,
  MapPin,
  Calendar,
  Star,
  Bookmark,
  CheckCircle2,
  Edit3,
  Loader2,
  AlertCircle,
  Save,
  X,
  Shield,
  Zap,
} from "lucide-react";
import { BADGE_TIERS } from "@/lib/badge-constants";

interface UserProfileData {
  user: {
    id: string;
    username: string;
    full_name: string;
    avatar_url?: string;
    location?: string;
    bio?: string;
    score: number;
    rank_badge: string;
    status: string;
    created_at: string;
  };
  spots: Array<{
    id: string;
    slug: string;
    name: string;
    water_body_type: string;
    latitude: number;
    longitude: number;
    state?: string;
    district?: string;
    cover_image_url?: string;
    avg_rating?: number;
    reviews_count?: number;
  }>;
  reviews: Array<{
    id: string;
    spot_id: string;
    rating: number;
    comment?: string;
    created_at: string;
    spot_name: string;
    spot_slug: string;
  }>;
  contributions: Array<{
    id: string;
    action_type: string;
    points: number;
    description: string;
    created_at: string;
  }>;
  stats: {
    approvedSpotsCount: number;
    reviewsCount: number;
    totalContributions: number;
    nextRank: string;
    pointsToNextRank: number;
  };
}

export default function UserProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const resolvedParams = use(params);
  const username = resolvedParams.username;

  const [data, setData] = useState<UserProfileData | null>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"spots" | "reviews" | "badges">("spots");

  // Profile edit modal state
  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState("");
  const [bio, setBio] = useState("");
  const [location, setLocation] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    async function loadProfile() {
      try {
        setLoading(true);
        const [profileRes, meRes] = await Promise.all([
          fetch(`/api/users/${username}`),
          fetch("/api/auth/me"),
        ]);

        if (!profileRes.ok) {
          throw new Error("User profile not found");
        }

        const profileData = await profileRes.json();
        setData(profileData);
        setFullName(profileData.user.full_name || "");
        setBio(profileData.user.bio || "");
        setLocation(profileData.user.location || "");
        setAvatarUrl(profileData.user.avatar_url || "");

        if (meRes.ok) {
          const meData = await meRes.json();
          setCurrentUser(meData.user);
        }
      } catch (err: any) {
        setError(err.message || "Failed to load profile");
      } finally {
        setLoading(false);
      }
    }
    loadProfile();
  }, [username]);

  const isOwnProfile = currentUser && data?.user && currentUser.id === data.user.id;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/users/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          bio,
          location,
          avatarUrl,
        }),
      });

      if (!res.ok) {
        throw new Error("Failed to update profile");
      }

      const updated = await res.json();
      if (data) {
        setData({
          ...data,
          user: {
            ...data.user,
            full_name: updated.user.full_name,
            bio: updated.user.bio,
            location: updated.user.location,
            avatar_url: updated.user.avatar_url,
          },
        });
      }
      setEditing(false);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
        <Navbar />
        <div className="flex-1 flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 text-teal-600 animate-spin" />
          <p className="text-xs text-slate-500">Loading angler profile...</p>
        </div>
        <BottomNav />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
        <Navbar />
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto">
          <AlertCircle className="w-12 h-12 text-rose-500 mb-3" />
          <h2 className="text-xl font-bold mb-2">Angler Not Found</h2>
          <p className="text-xs text-slate-500 mb-6">{error || "User does not exist"}</p>
          <Link
            href="/"
            className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold"
          >
            Back to Interactive Map
          </Link>
        </div>
        <BottomNav />
      </div>
    );
  }

  const { user, stats, spots, reviews } = data;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col pb-20">
      <Navbar />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-6">
        {/* Profile Header Card */}
        <div className="bg-white/90 border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-lg relative overflow-hidden">
          <div className="absolute top-0 right-0 w-96 h-96 bg-teal-700/10 rounded-full blur-3xl pointer-events-none" />

          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 relative z-10">
            {/* Avatar */}
            <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden border-4 border-teal-300 shadow-md bg-slate-100 shrink-0">
              {user.avatar_url ? (
                <img src={user.avatar_url} alt={user.full_name} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-teal-700 text-white font-extrabold text-3xl">
                  {user.full_name.charAt(0).toUpperCase()}
                </div>
              )}
            </div>

            {/* Profile Info */}
            <div className="flex flex-col flex-1 text-center sm:text-left gap-2 min-w-0">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                    {user.full_name}
                  </h1>
                  <p className="text-xs text-slate-500">@{user.username}</p>
                </div>

                {isOwnProfile && (
                  <button
                    onClick={() => setEditing(true)}
                    className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs font-semibold text-teal-700 transition-colors self-center sm:self-auto"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit Profile</span>
                  </button>
                )}
              </div>

              {user.bio && (
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-2xl mt-1">
                  {user.bio}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 text-xs text-slate-500 mt-2">
                {user.location && (
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-teal-600" />
                    {user.location}
                  </span>
                )}
                <span className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-teal-600" />
                  Joined {new Date(user.created_at).toLocaleDateString("en-IN", { month: "short", year: "numeric" })}
                </span>
              </div>
            </div>
          </div>

          {/* FishMap Score & Badges Bar */}
          <div className="mt-8 pt-6 border-t border-slate-200/80 grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-3 rounded-2xl bg-slate-100/60 border border-slate-200 flex flex-col items-center sm:items-start">
              <span className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">
                FishMap Score
              </span>
              <span className="text-xl sm:text-2xl font-black text-amber-700 flex items-center gap-1 mt-0.5">
                <Award className="w-5 h-5 text-amber-600" />
                {user.score}
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-slate-100/60 border border-slate-200 flex flex-col items-center sm:items-start">
              <span className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">
                Contributor Rank
              </span>
              <span className="text-sm sm:text-base font-bold text-teal-700 flex items-center gap-1 mt-1">
                <Shield className="w-4 h-4 text-teal-600" />
                {user.rank_badge}
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-slate-100/60 border border-slate-200 flex flex-col items-center sm:items-start">
              <span className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">
                Approved Spots
              </span>
              <span className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5">
                {stats.approvedSpotsCount}
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-slate-100/60 border border-slate-200 flex flex-col items-center sm:items-start">
              <span className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">
                Verified Reviews
              </span>
              <span className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5">
                {stats.reviewsCount}
              </span>
            </div>
          </div>

          {/* Next Rank Progress */}
          {stats.pointsToNextRank > 0 && (
            <div className="mt-4 p-3 rounded-2xl bg-teal-50/40 border border-teal-200/40 text-xs flex flex-col sm:flex-row items-center justify-between gap-2 text-teal-700">
              <span className="flex items-center gap-1.5 font-medium">
                <Zap className="w-4 h-4 text-amber-600 shrink-0" />
                Next milestone: <strong className="text-slate-900">{stats.nextRank}</strong>
              </span>
              <span className="text-[11px] text-teal-700">
                Only <strong className="text-amber-700 font-bold">{stats.pointsToNextRank} more points</strong> needed!
              </span>
            </div>
          )}
        </div>

        {/* Profile Tabs: Spots | Reviews | Badges */}
        <div className="flex items-center gap-2 border-b border-slate-200 text-xs font-semibold">
          <button
            onClick={() => setActiveTab("spots")}
            className={`pb-3 px-3 transition-colors ${
              activeTab === "spots"
                ? "text-teal-600 border-b-2 border-teal-400 font-bold"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            Approved Spots ({spots.length})
          </button>
          <button
            onClick={() => setActiveTab("reviews")}
            className={`pb-3 px-3 transition-colors ${
              activeTab === "reviews"
                ? "text-teal-600 border-b-2 border-teal-400 font-bold"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            Reviews Written ({reviews.length})
          </button>
          <button
            onClick={() => setActiveTab("badges")}
            className={`pb-3 px-3 transition-colors ${
              activeTab === "badges"
                ? "text-teal-600 border-b-2 border-teal-400 font-bold"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            Rank Tiers & Badges
          </button>
        </div>

        {/* Tab Content */}
        {activeTab === "spots" && (
          <div>
            {spots.length === 0 ? (
              <p className="text-xs text-slate-500 italic text-center py-12">
                No approved fishing spots publicly published yet.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {spots.map((spot) => (
                  <Link
                    key={spot.id}
                    href={`/spot/${spot.slug || spot.id}`}
                    className="bg-white border border-slate-200 hover:border-teal-300 rounded-2xl overflow-hidden shadow-lg group transition-all"
                  >
                    <div className="relative h-40 w-full bg-slate-100">
                      <img
                        src={
                          spot.cover_image_url ||
                          "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=400&q=80"
                        }
                        alt={spot.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                      <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/80 text-teal-700">
                        {spot.water_body_type}
                      </span>
                    </div>
                    <div className="p-4 flex flex-col gap-1">
                      <h3 className="font-bold text-sm text-slate-900 group-hover:text-teal-600 transition-colors truncate">
                        {spot.name}
                      </h3>
                      <p className="text-xs text-slate-500 truncate">
                        {[spot.district, spot.state].filter(Boolean).join(", ")}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "reviews" && (
          <div className="flex flex-col gap-3">
            {reviews.length === 0 ? (
              <p className="text-xs text-slate-500 italic text-center py-12">
                No written reviews yet.
              </p>
            ) : (
              reviews.map((rev) => (
                <div key={rev.id} className="p-4 rounded-2xl bg-white border border-slate-200 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <Link
                      href={`/spot/${rev.spot_slug || rev.spot_id}`}
                      className="font-bold text-sm text-slate-900 hover:text-teal-600 transition-colors"
                    >
                      {rev.spot_name}
                    </Link>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`w-3.5 h-3.5 ${
                            star <= rev.rating ? "text-amber-600 fill-amber-400" : "text-slate-700"
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  {rev.comment && <p className="text-xs text-slate-600">{rev.comment}</p>}
                  <span className="text-[10px] text-slate-500 self-end">
                    {new Date(rev.created_at).toLocaleDateString()}
                  </span>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === "badges" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {BADGE_TIERS.map((tier) => {
              const isUnlocked = user.score >= tier.minScore;
              return (
                <div
                  key={tier.badge}
                  className={`p-5 rounded-2xl border flex items-start gap-4 transition-all ${
                    isUnlocked
                      ? "bg-white border-teal-300 shadow-lg"
                      : "bg-slate-100 border-slate-200 opacity-60"
                  }`}
                >
                  <div
                    className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold text-lg shrink-0 ${
                      isUnlocked
                        ? "bg-teal-700 text-white"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    <Award className="w-6 h-6" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-sm text-slate-900">{tier.badge}</h4>
                      {isUnlocked && (
                        <span className="text-[10px] font-bold text-teal-600 bg-teal-50 border border-teal-200 px-2 py-0.2 rounded-full">
                          Unlocked
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 leading-relaxed">{tier.description}</p>
                    <span className="text-[10px] font-semibold text-amber-700 mt-1">
                      Requirement: {tier.minScore} points
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Profile Edit Modal */}
        {editing && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-150">
            <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-lg p-6 shadow-lg relative flex flex-col gap-4">
              <button
                onClick={() => setEditing(false)}
                className="absolute top-4 right-4 p-1 text-slate-500 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>

              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-teal-600" />
                Edit Angler Profile
              </h2>

              <form onSubmit={handleSaveProfile} className="flex flex-col gap-4 text-xs">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-teal-300"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Location</label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Bangalore, Karnataka"
                    className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-teal-300"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Bio</label>
                  <textarea
                    rows={3}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Favorite river beats, target fish species, angling techniques..."
                    className="w-full bg-slate-100 border border-slate-200 rounded-xl p-3 text-slate-900 focus:outline-none focus:border-teal-300 resize-none"
                  />
                </div>

                <ImageUploader
                  label="Update Avatar Photo"
                  initialImage={avatarUrl}
                  onUploadComplete={(url) => setAvatarUrl(url)}
                />

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="px-4 py-2 rounded-xl bg-slate-100 text-slate-600 font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold flex items-center gap-1.5"
                  >
                    {savingProfile ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    <span>Save Changes</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
