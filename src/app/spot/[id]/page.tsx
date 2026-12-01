"use client";

import React, { useEffect, useState, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";
import BottomNav from "@/components/BottomNav";
import ReportModal from "@/components/ReportModal";
import ImageUploader from "@/components/ImageUploader";
import {
  MapPin,
  Star,
  Fish,
  Compass,
  Bookmark,
  Flag,
  Share2,
  Calendar,
  User,
  Droplets,
  ExternalLink,
  ChevronLeft,
  Loader2,
  Send,
  CheckCircle2,
  AlertCircle,
  Leaf,
} from "lucide-react";

interface SpotDetail {
  id: string;
  slug: string;
  name: string;
  description?: string;
  water_body_type: string;
  latitude: number;
  longitude: number;
  state?: string;
  district?: string;
  status: string;
  created_by?: string;
  creator_name?: string;
  creator_username?: string;
  cover_image_url?: string;
  images: string[];
  created_at: string;
  updated_at: string;
  species?: Array<{
    species_id: string;
    common_name: string;
    scientific_name: string;
    primary_image?: string;
  }>;
  avg_rating?: number;
  reviews_count?: number;
  is_saved?: boolean;
}

interface ReviewItem {
  id: string;
  user_id: string;
  rating: number;
  comment?: string;
  images?: string[];
  created_at: string;
  username: string;
  full_name: string;
  avatar_url?: string;
  rank_badge: string;
}

export default function SpotDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const router = useRouter();
  const resolvedParams = use(params);
  const spotIdOrSlug = resolvedParams.id;

  const [spot, setSpot] = useState<SpotDetail | null>(null);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);

  // Review submission state
  const [userRating, setUserRating] = useState(5);
  const [userComment, setUserComment] = useState("");
  const [reviewPhoto, setReviewPhoto] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewSuccess, setReviewSuccess] = useState<string | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);

  // Fetch spot and reviews
  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const [spotRes, reviewsRes] = await Promise.all([
          fetch(`/api/spots/${spotIdOrSlug}`),
          fetch(`/api/spots/${spotIdOrSlug}/reviews`),
        ]);

        if (!spotRes.ok) {
          throw new Error("Spot not found or awaiting admin approval");
        }

        const spotData = await spotRes.json();
        setSpot(spotData.spot);
        setIsSaved(Boolean(spotData.spot.is_saved));

        if (reviewsRes.ok) {
          const reviewsData = await reviewsRes.json();
          setReviews(reviewsData.reviews || []);
        }
      } catch (err: any) {
        setError(err.message || "Failed to load fishing spot");
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [spotIdOrSlug]);

  const handleToggleSave = async () => {
    if (!spot) return;
    try {
      const res = await fetch(`/api/spots/${spot.id}`, { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        setIsSaved(data.saved);
      } else {
        router.push("/login");
      }
    } catch (err) {
      console.error("Save error:", err);
    }
  };

  const handleShare = async () => {
    if (navigator.share && spot) {
      try {
        await navigator.share({
          title: `${spot.name} - FishMap India`,
          text: `Check out this verified fishing spot on FishMap India: ${spot.name}`,
          url: window.location.href,
        });
      } catch {
        // copy to clipboard fallback
        navigator.clipboard.writeText(window.location.href);
        alert("Spot link copied to clipboard!");
      }
    } else {
      navigator.clipboard.writeText(window.location.href);
      alert("Spot link copied to clipboard!");
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!spot) return;

    setSubmittingReview(true);
    setReviewError(null);
    setReviewSuccess(null);

    try {
      const res = await fetch(`/api/spots/${spot.id}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rating: userRating,
          comment: userComment.trim() || undefined,
          images: reviewPhoto ? [reviewPhoto] : [],
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to submit review");
      }

      setReviewSuccess(data.message || "Review submitted! +3 Contributor Points earned.");
      setUserComment("");
      setReviewPhoto("");

      // Refresh reviews
      const refresh = await fetch(`/api/spots/${spot.id}/reviews`);
      if (refresh.ok) {
        const updated = await refresh.json();
        setReviews(updated.reviews || []);
      }
    } catch (err: any) {
      setReviewError(err.message || "Please sign in to write a review.");
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
        <Navbar />
        <div className="flex-1 flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 text-teal-600 animate-spin" />
          <p className="text-sm text-slate-500">Loading fishing spot details...</p>
        </div>
        <BottomNav />
      </div>
    );
  }

  if (error || !spot) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
        <Navbar />
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto">
          <AlertCircle className="w-12 h-12 text-rose-500 mb-3" />
          <h2 className="text-xl font-bold mb-2">Spot Unavailable</h2>
          <p className="text-sm text-slate-500 mb-6">
            {error || "This fishing spot is either private, pending admin review, or does not exist."}
          </p>
          <Link
            href="/"
            className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold transition-colors"
          >
            Return to Interactive Map
          </Link>
        </div>
        <BottomNav />
      </div>
    );
  }

  const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${spot.latitude},${spot.longitude}`;
  const ratingValue = spot.avg_rating ? parseFloat(String(spot.avg_rating)).toFixed(1) : null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col pb-20">
      <Navbar />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
        {/* Back Link & Quick Actions */}
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-teal-600 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Back to Map</span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              onClick={handleToggleSave}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                isSaved
                  ? "bg-amber-500 text-slate-900"
                  : "bg-white border border-slate-200 text-slate-600 hover:text-slate-900"
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${isSaved ? "fill-slate-900" : ""}`} />
              <span>{isSaved ? "Saved" : "Save Spot"}</span>
            </button>

            <button
              onClick={handleShare}
              className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-slate-900 transition-colors"
              title="Share spot"
            >
              <Share2 className="w-4 h-4" />
            </button>

            <button
              onClick={() => setReportModalOpen(true)}
              className="p-2 rounded-xl bg-white border border-slate-200 text-slate-500 hover:text-rose-600 transition-colors"
              title="Report issue with spot"
            >
              <Flag className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Hero Cover Image & Basic Metadata */}
        <div className="w-full rounded-3xl overflow-hidden border border-slate-200 shadow-md bg-white">
          <div className="relative w-full h-72 sm:h-96">
          <img
            src={
              spot.cover_image_url ||
              "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80"
            }
            alt={spot.name}
            className="w-full h-full object-cover"
          />

          {/* Water Body & Verification Badge */}
          <div className="absolute top-4 left-4 flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-teal-700 text-white shadow-lg backdrop-blur-md">
              <Droplets className="w-3.5 h-3.5" />
              {spot.water_body_type}
            </span>
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-teal-700/90 text-white shadow-lg backdrop-blur-md">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Verified Approved Spot
            </span>
          </div>

          </div>

          {/* Title and location */}
          <div className="px-5 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                {spot.name}
              </h1>
              <div className="flex items-center gap-2 text-sm text-slate-600 mt-1">
                <MapPin className="w-4 h-4 text-teal-600 shrink-0" />
                <span>{[spot.district, spot.state].filter(Boolean).join(", ") || "India"}</span>
                <span className="text-slate-500">•</span>
                <span className="font-mono text-xs text-slate-500">
                  {spot.latitude.toFixed(4)}°N, {spot.longitude.toFixed(4)}°E
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <a
                href={googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-xs shadow-lg transition-all"
              >
                <Compass className="w-4 h-4" />
                <span>Get Directions</span>
                <ExternalLink className="w-3 h-3 text-white" />
              </a>
            </div>
          </div>
        </div>

        {/* Spot Gallery if multiple photos */}
        {spot.images && spot.images.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-2">
            {spot.images.map((img, i) => (
              <img
                key={i}
                src={img}
                alt={`${spot.name} view ${i + 1}`}
                className="w-28 h-20 rounded-xl object-cover border border-slate-200 hover:border-teal-300 transition-colors cursor-pointer shrink-0"
              />
            ))}
          </div>
        )}

        {/* Grid Content: Description + Species Reported */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Info */}
          <div className="lg:col-span-2 flex flex-col gap-6">
            {/* Description Card */}
            <div className="bg-white/90 border border-slate-200 rounded-2xl p-6 shadow-md flex flex-col gap-3">
              <h2 className="text-base font-bold text-slate-900 uppercase tracking-wider text-xs text-teal-600">
                About this Fishing Spot
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                {spot.description ||
                  "No detailed description provided yet. Anglers report productive waters during early morning and dusk sessions."}
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-4 border-t border-slate-200 text-xs text-slate-500">
                <div className="flex items-center gap-1.5">
                  <User className="w-4 h-4 text-teal-600" />
                  <span>
                    Discovered by{" "}
                    <Link
                      href={`/profile/${spot.creator_username || "community"}`}
                      className="font-bold text-slate-700 hover:text-teal-600 transition-colors"
                    >
                      {spot.creator_name || "Community Angler"}
                    </Link>
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-teal-600" />
                  <span>
                    Reported on {new Date(spot.created_at).toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" })}
                  </span>
                </div>
              </div>
            </div>

            {/* Fish Species Reported Card */}
            <div className="bg-white/90 border border-slate-200 rounded-2xl p-6 shadow-md flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Fish className="w-5 h-5 text-teal-600" />
                  <h2 className="text-base font-bold text-slate-900">
                    Reported Fish Species ({spot.species?.length || 0})
                  </h2>
                </div>
                <span className="text-xs text-slate-500">Verified by community</span>
              </div>

              {spot.species && spot.species.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {spot.species.map((spec) => (
                    <Link
                      key={spec.species_id}
                      href={`/fish/${spec.species_id}`}
                      className="flex items-center gap-3 p-3 rounded-xl bg-slate-100/80 hover:bg-slate-100 border border-slate-200 hover:border-teal-300 transition-all group"
                    >
                      <img
                        src={
                          spec.primary_image ||
                          "https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=200&q=80"
                        }
                        alt={spec.common_name}
                        className="w-12 h-12 rounded-lg object-cover group-hover:scale-105 transition-transform"
                      />
                      <div className="flex flex-col min-w-0">
                        <span className="font-bold text-xs text-slate-900 group-hover:text-teal-600 transition-colors truncate">
                          {spec.common_name}
                        </span>
                        <span className="text-[11px] text-slate-500 italic truncate font-serif">
                          {spec.scientific_name}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500 italic">No specific species listed.</p>
              )}
            </div>

            {/* Reviews Section */}
            <div className="bg-white/90 border border-slate-200 rounded-2xl p-6 shadow-md flex flex-col gap-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                    <Star className="w-5 h-5 text-amber-600 fill-amber-400" />
                    Angler Reviews & Catches ({reviews.length})
                  </h2>
                  {ratingValue && (
                    <p className="text-xs text-slate-500 mt-0.5">
                      Average rating: <span className="font-bold text-amber-700">{ratingValue}</span> out of 5 stars
                    </p>
                  )}
                </div>
              </div>

              {/* Add Review Form */}
              <form onSubmit={handleReviewSubmit} className="bg-slate-100/70 border border-slate-200/80 rounded-2xl p-4 flex flex-col gap-3">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Leave a Review / Catch Report (+3 pts)
                </h3>

                {reviewSuccess && (
                  <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-700 text-xs flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{reviewSuccess}</span>
                  </div>
                )}

                {reviewError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{reviewError}</span>
                  </div>
                )}

                {/* Star rating selector */}
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-500 mr-2">Your Rating:</span>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setUserRating(star)}
                      className="p-1 focus:outline-none"
                    >
                      <Star
                        className={`w-6 h-6 transition-colors ${
                          star <= userRating
                            ? "text-amber-600 fill-amber-400"
                            : "text-slate-600 hover:text-slate-500"
                        }`}
                      />
                    </button>
                  ))}
                  <span className="text-xs font-bold text-amber-700 ml-2">
                    {userRating} / 5
                  </span>
                </div>

                {/* Comment box */}
                <textarea
                  value={userComment}
                  onChange={(e) => setUserComment(e.target.value)}
                  rows={3}
                  placeholder="Share recent catches, productive bait, access directions or water condition..."
                  className="w-full bg-white border border-slate-200 rounded-xl p-3 text-xs text-slate-900 placeholder-slate-500 focus:outline-none focus:border-teal-300 resize-none"
                />

                {/* Optional Catch Photo */}
                <ImageUploader
                  label="Attach Catch Photo (Optional)"
                  onUploadComplete={(url) => setReviewPhoto(url)}
                />

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold shadow-md transition-colors"
                  >
                    {submittingReview ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Publishing...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        <span>Submit Review</span>
                      </>
                    )}
                  </button>
                </div>
              </form>

              {/* Reviews List */}
              <div className="flex flex-col gap-3">
                {reviews.length === 0 ? (
                  <p className="text-xs text-slate-500 italic text-center py-4">
                    No reviews yet. Be the first angler to rate this spot!
                  </p>
                ) : (
                  reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="p-4 rounded-xl bg-slate-100/40 border border-slate-200 flex flex-col gap-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          {rev.avatar_url ? (
                            <img
                              src={rev.avatar_url}
                              alt={rev.full_name}
                              className="w-8 h-8 rounded-full object-cover border border-slate-200"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-teal-700 text-white font-bold flex items-center justify-center text-xs">
                              {rev.full_name.charAt(0)}
                            </div>
                          )}
                          <div className="flex flex-col">
                            <span className="text-xs font-bold text-slate-900">{rev.full_name}</span>
                            <span className="text-[10px] text-teal-600 font-medium">
                              {rev.rank_badge}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              className={`w-3.5 h-3.5 ${
                                star <= rev.rating
                                  ? "text-amber-600 fill-amber-400"
                                  : "text-slate-700"
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      {rev.comment && (
                        <p className="text-xs text-slate-600 leading-relaxed">{rev.comment}</p>
                      )}

                      {rev.images && rev.images.length > 0 && (
                        <div className="flex gap-2 pt-1">
                          {rev.images.map((img, i) => (
                            <img
                              key={i}
                              src={img}
                              alt="Catch photo"
                              className="w-20 h-20 rounded-lg object-cover border border-slate-200"
                            />
                          ))}
                        </div>
                      )}

                      <span className="text-[10px] text-slate-500 self-end">
                        {new Date(rev.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Sidebar / Quick Info Card */}
          <div className="flex flex-col gap-6">
            {/* Quick Facts Card */}
            <div className="bg-white/90 border border-slate-200 rounded-2xl p-5 shadow-md flex flex-col gap-4">
              <h3 className="text-xs font-bold text-teal-600 uppercase tracking-wider">
                Spot Overview
              </h3>

              <div className="flex flex-col gap-3 text-xs divide-y divide-slate-200">
                <div className="flex items-center justify-between pb-2">
                  <span className="text-slate-500">Water Body</span>
                  <span className="font-semibold text-slate-900">{spot.water_body_type}</span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-slate-500">State</span>
                  <span className="font-semibold text-slate-900">{spot.state || "Not specified"}</span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-slate-500">District</span>
                  <span className="font-semibold text-slate-900">{spot.district || "Not specified"}</span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-slate-500">Latitude</span>
                  <span className="font-mono text-slate-600">{spot.latitude.toFixed(5)}</span>
                </div>
                <div className="flex items-center justify-between pt-2">
                  <span className="text-slate-500">Longitude</span>
                  <span className="font-mono text-slate-600">{spot.longitude.toFixed(5)}</span>
                </div>
              </div>

              <a
                href={googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs font-semibold text-teal-700 transition-colors mt-2"
              >
                <Compass className="w-4 h-4 text-teal-600" />
                <span>Open in Google Maps</span>
                <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
              </a>
            </div>

            {/* Respect Nature & Catch Policy Card */}
            <div className="bg-teal-50 border border-teal-200/40 rounded-2xl p-5 shadow-md flex flex-col gap-2 text-xs">
              <span className="font-bold text-teal-600 flex items-center gap-1.5">
                <Leaf className="w-4 h-4 text-teal-600" /> Angler Code of Ethics
              </span>
              <p className="text-slate-600 text-[11px] leading-relaxed">
                Practice Catch & Release for endangered species like Golden Mahseer. Do not leave plastic lines, hooks, or trash at the water’s edge. Respect local fishery regulations and private property.
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Report Modal */}
      <ReportModal
        isOpen={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        targetType="spot"
        targetId={spot.id}
        targetName={spot.name}
      />

      <BottomNav />
    </div>
  );
}
