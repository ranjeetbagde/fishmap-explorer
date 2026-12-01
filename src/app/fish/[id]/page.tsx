"use client";

import React, { useEffect, useState, use } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import BottomNav from "@/components/BottomNav";
import attribution from "@/lib/fish-image-attribution.json";
import {
  Fish,
  Droplet,
  Ruler,
  MapPin,
  Shield,
  ChevronLeft,
  Loader2,
  AlertCircle,
  ExternalLink,
  BookOpen,
  Languages,
  ArrowRight,
} from "lucide-react";

interface SpeciesDetail {
  id: string;
  species_id: string;
  scientific_name: string;
  common_name: string;
  genus?: string;
  family?: string;
  order_name?: string;
  class_name?: string;
  phylum?: string;
  water_type?: string;
  habitat?: string;
  preferred_habitat?: string;
  native_status?: string;
  endemic_status?: string;
  invasive_status?: string;
  conservation_status?: string;
  identification_summary?: string;
  typical_size?: string;
  maximum_size?: string;
  fishing_relevance?: string;
  primary_image?: string;
  images?: Array<{ image_url: string; photographer?: string; source?: string }>;
  local_names?: Array<{ language: string; name: string; name_type: string }>;
  synonyms?: string[];
  distribution?: Array<{ state?: string; region?: string; basin?: string; notes?: string }>;
  reported_spots?: Array<{
    id: string;
    slug: string;
    name: string;
    water_body_type: string;
    state?: string;
    district?: string;
    cover_image_url?: string;
  }>;
}

export default function FishDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const speciesId = resolvedParams.id;

  const [species, setSpecies] = useState<SpeciesDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadSpecies() {
      try {
        setLoading(true);
        const res = await fetch(`/api/species/${speciesId}`);
        if (!res.ok) {
          throw new Error("Fish species not found in database");
        }
        const data = await res.json();
        setSpecies(data.species);
      } catch (err: any) {
        setError(err.message || "Failed to load fish species");
      } finally {
        setLoading(false);
      }
    }
    loadSpecies();
  }, [speciesId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
        <Navbar />
        <div className="flex-1 flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 text-teal-600 animate-spin" />
          <p className="text-sm text-slate-500">Loading species data from Master Database...</p>
        </div>
        <BottomNav />
      </div>
    );
  }

  if (error || !species) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
        <Navbar />
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto">
          <AlertCircle className="w-12 h-12 text-rose-500 mb-3" />
          <h2 className="text-xl font-bold mb-2">Species Not Found</h2>
          <p className="text-sm text-slate-500 mb-6">
            {error || "The requested species record could not be found."}
          </p>
          <Link
            href="/fish"
            className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold transition-colors"
          >
            Back to Species Directory
          </Link>
        </div>
        <BottomNav />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col pb-20">
      <Navbar />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
        {/* Back Link */}
        <div>
          <Link
            href="/fish"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-teal-600 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Back to Species Database</span>
          </Link>
        </div>

        {/* Hero Card */}
        <div className="w-full rounded-3xl overflow-hidden border border-slate-200 shadow-md bg-white">
          <div className="relative w-full h-72 sm:h-96 bg-slate-100">
          <img
            src={
              species.primary_image ||
              "https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=1200&q=80"
            }
            alt={species.common_name}
            className="w-full h-full object-contain"
          />

          {/* Badges */}
          <div className="absolute top-4 left-4 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-teal-700 text-white shadow-lg backdrop-blur-md">
              <Droplet className="w-3.5 h-3.5 shrink-0" />
              {species.water_type || "Freshwater"}
            </span>

            {species.conservation_status && (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-white/80 text-amber-700 border border-amber-200 shadow-lg backdrop-blur-md">
                <Shield className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                IUCN: {species.conservation_status}
              </span>
            )}
          </div>

          {/* Photo credit (Wikimedia Commons) */}
          {(() => {
            const credit = (
              attribution as Record<string, { page?: string; artist?: string; license?: string }>
            )[species.species_id];
            if (!credit?.page) return null;
            const rawArtist = (credit.artist || "").replace(/<[^>]*>/g, "").trim();
            const artist =
              !rawArtist || /unknown author/i.test(rawArtist)
                ? "Wikimedia Commons"
                : rawArtist;
            return (
              <a
                href={credit.page}
                target="_blank"
                rel="noopener noreferrer"
                className="absolute bottom-2 right-2 text-[10px] text-white/90 bg-black/50 px-2 py-0.5 rounded-full backdrop-blur-sm hover:bg-black/70"
              >
                Photo: {artist}
                {credit.license ? ` · ${credit.license}` : ""}
              </a>
            );
          })()}

          </div>

          {/* Title Area */}
          <div className="px-5 sm:px-6 py-5">
            <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              {species.common_name}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 italic font-serif mt-0.5">
              {species.scientific_name}
            </p>
          </div>
        </div>

        {/* Grid: Taxonomy & Identification + Local Names & Reported Spots */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Info */}
          <div className="lg:col-span-2 flex flex-col gap-6">
            {/* Identification & Angling Relevance */}
            <div className="bg-white/90 border border-slate-200 rounded-2xl p-6 shadow-md flex flex-col gap-4">
              <h2 className="text-xs font-bold text-teal-600 uppercase tracking-wider flex items-center gap-1.5">
                <BookOpen className="w-4 h-4" />
                Identification & Field Summary
              </h2>

              <p className="text-sm text-slate-600 leading-relaxed">
                {species.identification_summary ||
                  "Detailed morphology summary being verified with Zoological Survey of India records."}
              </p>

              {species.preferred_habitat && (
                <div className="p-3 rounded-xl bg-slate-100/60 border border-slate-200 text-xs text-slate-600">
                  <span className="font-bold text-teal-600">Habitat: </span>
                  {species.preferred_habitat}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-200 text-xs">
                {species.typical_size && (
                  <div className="flex items-center gap-2 text-slate-600">
                    <Ruler className="w-4 h-4 text-teal-600 shrink-0" />
                    <div>
                      <span className="text-slate-500 block text-[10px]">Typical Size:</span>
                      <span className="font-semibold">{species.typical_size}</span>
                    </div>
                  </div>
                )}
                {species.maximum_size && (
                  <div className="flex items-center gap-2 text-slate-600">
                    <Ruler className="w-4 h-4 text-teal-600 shrink-0" />
                    <div>
                      <span className="text-slate-500 block text-[10px]">Max Reported Size:</span>
                      <span className="font-semibold">{species.maximum_size}</span>
                    </div>
                  </div>
                )}
                {species.fishing_relevance && (
                  <div className="sm:col-span-2 flex items-center gap-2 text-slate-600 pt-1">
                    <Fish className="w-4 h-4 text-amber-600 shrink-0" />
                    <div>
                      <span className="text-slate-500 block text-[10px]">Angling Relevance:</span>
                      <span className="font-semibold text-amber-700">{species.fishing_relevance}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Indian Regional Names Table */}
            {species.local_names && species.local_names.length > 0 && (
              <div className="bg-white/90 border border-slate-200 rounded-2xl p-6 shadow-md flex flex-col gap-4">
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Languages className="w-4 h-4 text-teal-600" /> Indian Vernacular & Regional Names
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {species.local_names.map((item, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-xl bg-slate-100/60 border border-slate-200 flex flex-col"
                    >
                      <span className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">
                        {item.language}
                      </span>
                      <span className="text-sm font-bold text-amber-700">{item.name}</span>
                      <span className="text-[10px] text-slate-500 capitalize">
                        {item.name_type || "local"} name
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Approved Fishing Spots Where This Fish is Reported */}
            <div className="bg-white/90 border border-slate-200 rounded-2xl p-6 shadow-md flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-teal-600" />
                  Reported at Approved Fishing Spots ({species.reported_spots?.length || 0})
                </h2>
                <Link
                  href={`/?species=${encodeURIComponent(species.common_name)}`}
                  className="text-xs text-teal-600 hover:text-teal-700 font-semibold"
                >
                  <span className="inline-flex items-center gap-1">View on Map <ArrowRight className="w-3.5 h-3.5" /></span>
                </Link>
              </div>

              {species.reported_spots && species.reported_spots.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {species.reported_spots.map((spot) => (
                    <Link
                      key={spot.id}
                      href={`/spot/${spot.slug || spot.id}`}
                      className="flex items-center gap-3 p-3 rounded-xl bg-slate-100/80 hover:bg-slate-100 border border-slate-200 hover:border-teal-300 transition-all group"
                    >
                      <img
                        src={
                          spot.cover_image_url ||
                          "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=200&q=80"
                        }
                        alt={spot.name}
                        className="w-14 h-14 rounded-lg object-cover group-hover:scale-105 transition-transform shrink-0"
                      />
                      <div className="flex flex-col min-w-0">
                        <span className="font-bold text-xs text-slate-900 group-hover:text-teal-600 transition-colors truncate">
                          {spot.name}
                        </span>
                        <span className="text-[11px] text-slate-500 truncate">
                          {[spot.district, spot.state].filter(Boolean).join(", ")}
                        </span>
                        <span className="text-[10px] text-teal-600 mt-1 font-medium">
                          {spot.water_body_type}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="p-6 rounded-xl bg-slate-100/40 border border-slate-200 text-center flex flex-col items-center gap-2">
                  <p className="text-xs text-slate-500 italic">
                    No approved fishing spots have reported catching {species.common_name} yet.
                  </p>
                  <Link
                    href="/add-spot"
                    className="mt-1 px-4 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold"
                  >
                    Submit a Spot with this Fish (+25 pts)
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Sidebar: Taxonomy & Distribution */}
          <div className="flex flex-col gap-6">
            {/* Scientific Classification Card */}
            <div className="bg-white/90 border border-slate-200 rounded-2xl p-5 shadow-md flex flex-col gap-3">
              <h3 className="text-xs font-bold text-teal-600 uppercase tracking-wider">
                Taxonomic Hierarchy
              </h3>

              <div className="flex flex-col gap-2 text-xs divide-y divide-slate-200">
                <div className="flex items-center justify-between pb-1.5">
                  <span className="text-slate-500">Order</span>
                  <span className="font-semibold text-slate-900">{species.order_name || "N/A"}</span>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-slate-500">Family</span>
                  <span className="font-semibold text-slate-900">{species.family || "N/A"}</span>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-slate-500">Genus</span>
                  <span className="font-semibold text-slate-900 italic">{species.genus || "N/A"}</span>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-slate-500">Scientific Name</span>
                  <span className="font-serif italic text-teal-700 font-semibold">{species.scientific_name}</span>
                </div>
                <div className="flex items-center justify-between pt-1.5">
                  <span className="text-slate-500">Species ID</span>
                  <span className="font-mono text-[10px] text-slate-500">{species.species_id}</span>
                </div>
              </div>
            </div>

            {/* India Distribution Card */}
            {species.distribution && species.distribution.length > 0 && (
              <div className="bg-white/90 border border-slate-200 rounded-2xl p-5 shadow-md flex flex-col gap-3">
                <h3 className="text-xs font-bold text-teal-600 uppercase tracking-wider">
                  India Basin Distribution
                </h3>
                <div className="flex flex-col gap-2">
                  {species.distribution.map((dist, i) => (
                    <div key={i} className="p-2.5 rounded-xl bg-slate-100/60 border border-slate-200 text-xs">
                      <p className="font-semibold text-slate-900">{dist.state || dist.region}</p>
                      {dist.basin && (
                        <p className="text-[11px] text-slate-500">Basin: {dist.basin}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      <BottomNav />
    </div>
  );
}
