"use client";

import React from "react";
import Link from "next/link";
import { Fish, Droplets, Ruler, ArrowRight } from "lucide-react";

export interface FishSpeciesItem {
  id: string;
  species_id: string;
  scientific_name: string;
  common_name: string;
  genus?: string;
  family?: string;
  water_type?: string;
  typical_size?: string;
  fishing_relevance?: string;
  primary_image?: string;
  local_names?: Array<{ language: string; name: string; name_type: string }>;
}

export default function FishSpeciesCard({ species }: { species: FishSpeciesItem }) {
  // Find a popular Hindi or Bengali local name if available
  const hindiName = species.local_names?.find((n) => n.language.toLowerCase() === "hindi")?.name;
  const bengaliName = species.local_names?.find((n) => n.language.toLowerCase() === "bengali")?.name;
  const popularLocal = hindiName || bengaliName || species.local_names?.[0]?.name;

  return (
    <Link
      href={`/fish/${species.species_id}`}
      className="group bg-white/90 border border-slate-200 hover:border-teal-300 rounded-2xl overflow-hidden shadow-lg transition-all flex flex-col"
    >
      {/* Photo */}
      <div className="relative h-44 w-full bg-slate-100 overflow-hidden">
        <img
          src={
            species.primary_image ||
            "https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=600&q=80"
          }
          alt={species.common_name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />

        {/* Water Type Badge */}
        <div className="absolute top-2.5 left-2.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-white/80 backdrop-blur-md text-teal-700 border border-teal-200 px-2.5 py-0.5 rounded-full">
            <Droplets className="w-3 h-3 text-teal-600" />
            {species.water_type || "Freshwater"}
          </span>
        </div>

        {/* Family Pill */}
        {species.family && (
          <div className="absolute top-2.5 right-2.5">
            <span className="text-[10px] font-medium bg-white/70 text-slate-600 px-2 py-0.5 rounded-full backdrop-blur-md">
              {species.family}
            </span>
          </div>
        )}
      </div>

      {/* Details */}
      <div className="p-4 flex flex-col flex-1 justify-between gap-3 text-slate-900">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-bold text-base text-slate-900 group-hover:text-teal-600 transition-colors line-clamp-1">
              {species.common_name}
            </h3>
            {popularLocal && (
              <span className="text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md shrink-0">
                {popularLocal}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 italic line-clamp-1 mt-0.5 font-serif">
            {species.scientific_name}
          </p>
        </div>

        <div className="flex flex-col gap-1.5 pt-2 border-t border-slate-200/80 text-[11px] text-slate-600">
          {species.typical_size && (
            <div className="flex items-center gap-1.5 text-slate-500">
              <Ruler className="w-3.5 h-3.5 text-teal-600 shrink-0" />
              <span className="truncate">{species.typical_size}</span>
            </div>
          )}
          {species.fishing_relevance && (
            <div className="flex items-center gap-1.5 text-slate-500">
              <Fish className="w-3.5 h-3.5 text-teal-600 shrink-0" />
              <span className="truncate">{species.fishing_relevance}</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-2 text-xs font-semibold text-teal-600 group-hover:text-teal-700 transition-colors">
          <span>Explore Taxonomy & Spots</span>
          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
        </div>
      </div>
    </Link>
  );
}
