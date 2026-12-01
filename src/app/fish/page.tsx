"use client";

import React, { useState, useEffect, useCallback } from "react";
import Navbar from "@/components/Navbar";
import BottomNav from "@/components/BottomNav";
import FishSpeciesCard, { FishSpeciesItem } from "@/components/FishSpeciesCard";
import {
  Fish,
  Search,
  SlidersHorizontal,
  X,
  Droplets,
  Loader2,
  Sparkles,
} from "lucide-react";

export default function FishDirectoryPage() {
  const [speciesList, setSpeciesList] = useState<FishSpeciesItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedWaterType, setSelectedWaterType] = useState("");
  const [selectedFamily, setSelectedFamily] = useState("");

  const popularFamilies = [
    "Cyprinidae",
    "Bagridae",
    "Siluridae",
    "Channidae",
    "Latidae",
    "Balitoridae",
    "Gobiidae",
    "Mastacembelidae",
  ];

  const fetchSpecies = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (searchTerm.trim()) params.set("q", searchTerm.trim());
      if (selectedFamily) params.set("family", selectedFamily);
      params.set("limit", "48");

      const res = await fetch(`/api/species?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        let list: FishSpeciesItem[] = data.species || [];

        if (selectedWaterType) {
          list = list.filter((s) =>
            s.water_type?.toLowerCase().includes(selectedWaterType.toLowerCase())
          );
        }

        setSpeciesList(list);
      }
    } catch (err) {
      console.error("Error loading fish species:", err);
    } finally {
      setLoading(false);
    }
  }, [searchTerm, selectedWaterType, selectedFamily]);

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchSpecies();
    }, 250);
    return () => clearTimeout(timer);
  }, [fetchSpecies]);

  // Quick preset search buttons
  const popularPresets = [
    { label: "Rohu (Labeo)", term: "rohu" },
    { label: "Catla", term: "catla" },
    { label: "Mahseer", term: "mahseer" },
    { label: "Murrel (Snakehead)", term: "channa" },
    { label: "Wallago (Boal)", term: "wallago" },
    { label: "Bhetki (Barramundi)", term: "bhetki" },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col pb-20">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-6">
        {/* Header Banner */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2 text-teal-600 text-xs font-bold uppercase tracking-wider">
            <Fish className="w-4 h-4" />
            <span>Central Biodiversity Master Database</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Indian Fish Species Explorer
          </h1>
          <p className="text-sm text-slate-500 max-w-2xl">
            Search native freshwater carps, predatory river catfishes, and coastal sportfish across India by common name, regional Indian names (Hindi, Bengali, Odia, Telugu, Tamil, Marathi), or scientific taxonomy.
          </p>
        </div>

        {/* Search Bar & Quick Filters */}
        <div className="flex flex-col gap-3">
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-teal-600">
              <Search className="w-5 h-5" />
            </div>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by common name (e.g. Rohu, Rui, Katla, Mahseer, Bhetki, or scientific 'labeo')..."
              className="w-full pl-11 pr-10 py-3.5 rounded-2xl bg-white border border-slate-200/80 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-teal-300 shadow-md"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm("")}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-500 hover:text-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Quick presets pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
            <span className="text-slate-500 shrink-0 font-medium flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              Popular:
            </span>
            {popularPresets.map((preset) => (
              <button
                key={preset.term}
                onClick={() => setSearchTerm(preset.term)}
                className={`px-3 py-1 rounded-full border transition-colors shrink-0 ${
                  searchTerm.toLowerCase() === preset.term.toLowerCase()
                    ? "bg-teal-700 text-white border-teal-300"
                    : "bg-white border-slate-200 text-slate-600 hover:border-slate-200"
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {/* Filters row: Water Type & Family */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <select
              value={selectedWaterType}
              onChange={(e) => setSelectedWaterType(e.target.value)}
              className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-600 focus:outline-none focus:border-teal-300"
            >
              <option value="">All Water Types</option>
              <option value="Freshwater">Freshwater</option>
              <option value="Brackish">Brackish / Estuarine</option>
              <option value="Marine">Marine / Coastal</option>
            </select>

            <select
              value={selectedFamily}
              onChange={(e) => setSelectedFamily(e.target.value)}
              className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-600 focus:outline-none focus:border-teal-300"
            >
              <option value="">All Taxonomic Families</option>
              {popularFamilies.map((fam) => (
                <option key={fam} value={fam}>
                  Family {fam}
                </option>
              ))}
            </select>

            {(searchTerm || selectedWaterType || selectedFamily) && (
              <button
                onClick={() => {
                  setSearchTerm("");
                  setSelectedWaterType("");
                  setSelectedFamily("");
                }}
                className="text-xs text-teal-600 hover:text-teal-700 font-semibold px-2 py-1"
              >
                Clear Filters
              </button>
            )}

            <div className="ml-auto text-xs text-slate-500">
              Showing <span className="font-bold text-teal-700">{speciesList.length}</span> species
            </div>
          </div>
        </div>

        {/* Species Card Grid */}
        {loading ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 text-teal-600 animate-spin" />
            <p className="text-xs text-slate-500">Searching 395+ Indian species...</p>
          </div>
        ) : speciesList.length === 0 ? (
          <div className="py-20 text-center flex flex-col items-center gap-3 max-w-md mx-auto">
            <Fish className="w-12 h-12 text-slate-600" />
            <h3 className="text-base font-bold text-slate-900">No matching fish species found</h3>
            <p className="text-xs text-slate-500">
              Try searching with another spelling, regional language term, or clear existing filters.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {speciesList.map((spec) => (
              <FishSpeciesCard key={spec.species_id} species={spec} />
            ))}
          </div>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
