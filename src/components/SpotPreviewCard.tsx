"use client";

import React from "react";
import Link from "next/link";
import {
  MapPin,
  Star,
  Fish,
  Compass,
  ArrowRight,
  ExternalLink,
  X,
  Droplets,
} from "lucide-react";

export interface SpotPreviewData {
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
  species?: Array<{
    species_id: string;
    common_name: string;
    scientific_name: string;
    primary_image?: string;
  }>;
}

interface SpotPreviewCardProps {
  spot: SpotPreviewData | null;
  onClose: () => void;
}

export default function SpotPreviewCard({ spot, onClose }: SpotPreviewCardProps) {
  if (!spot) return null;

  const rating = spot.avg_rating ? parseFloat(String(spot.avg_rating)).toFixed(1) : null;
  const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${spot.latitude},${spot.longitude}`;

  return (
    <div className="fixed md:absolute bottom-16 md:bottom-6 left-3 right-3 md:left-6 md:right-auto md:w-[380px] z-30 animate-in slide-in-from-bottom-5 duration-200">
      <div className="bg-white/95 backdrop-blur-md border border-slate-200 rounded-2xl shadow-lg overflow-hidden text-slate-900 flex flex-col">
        {/* Cover Image & Quick Badges */}
        <div className="relative h-44 w-full bg-slate-100">
          <img
            src={
              spot.cover_image_url ||
              "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=800&q=80"
            }
            alt={spot.name}
            className="w-full h-full object-cover"
          />

          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/90 hover:bg-white backdrop-blur-md text-slate-600 hover:text-slate-900 flex items-center justify-center transition-colors"
            aria-label="Close preview"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Water Body & Rating Badges */}
          <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-teal-700/90 text-white backdrop-blur-md">
              <Droplets className="w-3 h-3" />
              {spot.water_body_type}
            </span>

            {rating && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-amber-400 text-slate-900 backdrop-blur-md">
                <Star className="w-3 h-3 fill-slate-900" />
                {rating} ({spot.reviews_count || 1})
              </span>
            )}
          </div>
        </div>

        {/* Content */}
        <div className="p-4 flex flex-col gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 line-clamp-1 leading-snug">
              {spot.name}
            </h3>
            <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5">
              <MapPin className="w-3.5 h-3.5 text-teal-600 shrink-0" />
              <span className="truncate">
                {[spot.district, spot.state].filter(Boolean).join(", ") || "India"}
              </span>
              <span className="text-slate-600">•</span>
              <span className="text-slate-500 font-mono text-[11px]">
                {spot.latitude.toFixed(3)}, {spot.longitude.toFixed(3)}
              </span>
            </div>
          </div>

          {/* Reported Species Preview */}
          {spot.species && spot.species.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                <Fish className="w-3 h-3 text-teal-600" />
                Reported Fish ({spot.species.length})
              </p>
              <div className="flex flex-wrap gap-1.5 max-h-16 overflow-y-auto">
                {spot.species.slice(0, 4).map((spec) => (
                  <span
                    key={spec.species_id}
                    className="inline-flex items-center gap-1 text-[11px] font-medium bg-white hover:bg-slate-100 border border-slate-200/80 px-2 py-0.5 rounded-full text-teal-700"
                  >
                    <Fish className="w-3 h-3 text-teal-600 shrink-0" />
                    <span>{spec.common_name}</span>
                  </span>
                ))}
                {spot.species.length > 4 && (
                  <span className="text-[10px] text-slate-500 self-center">
                    +{spot.species.length - 4} more
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center gap-2 pt-1 border-t border-slate-200/80">
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs font-semibold text-slate-700 transition-colors"
            >
              <Compass className="w-3.5 h-3.5 text-teal-600" />
              <span>Directions</span>
              <ExternalLink className="w-3 h-3 text-slate-500" />
            </a>

            <Link
              href={`/spot/${spot.slug || spot.id}`}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold shadow-md transition-all"
            >
              <span>Spot Details</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
