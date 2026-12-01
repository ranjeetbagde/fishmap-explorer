"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

// Configure MapLibre Web Worker to load from public directory
if (typeof window !== "undefined") {
  maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");
}
import Navbar from "@/components/Navbar";
import BottomNav from "@/components/BottomNav";
import ImageUploader from "@/components/ImageUploader";
import {
  MapPin,
  Fish,
  Droplets,
  Plus,
  X,
  Loader2,
  Navigation,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Camera,
} from "lucide-react";
import { INDIA_MAP_CENTER, getDefaultMapStyle } from "@/lib/map-config";
import { WATER_BODY_TYPES } from "@/lib/constants";

interface SpeciesOption {
  species_id: string;
  common_name: string;
  scientific_name: string;
}

export default function AddSpotPage() {
  const router = useRouter();
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);

  // Auth state
  const [user, setUser] = useState<any>(null);
  const [authChecking, setAuthChecking] = useState(true);

  // Form state
  const [name, setName] = useState("");
  const [waterBodyType, setWaterBodyType] = useState("River");
  const [state, setState] = useState("");
  const [district, setDistrict] = useState("");
  const [description, setDescription] = useState("");
  const [latitude, setLatitude] = useState<number>(20.5937);
  const [longitude, setLongitude] = useState<number>(78.9629);
  const [hasPinned, setHasPinned] = useState(false);
  const [coverImageUrl, setCoverImageUrl] = useState("");
  const [additionalImages, setAdditionalImages] = useState<string[]>([]);

  // Species selection state
  const [selectedSpecies, setSelectedSpecies] = useState<SpeciesOption[]>([]);
  const [speciesSearch, setSpeciesSearch] = useState("");
  const [speciesSearchResults, setSpeciesSearchResults] = useState<SpeciesOption[]>([]);
  const [isSearchingSpecies, setIsSearchingSpecies] = useState(false);
  const [speciesDropdownOpen, setSpeciesDropdownOpen] = useState(false);

  // Submission state
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [submittedSpotSlug, setSubmittedSpotSlug] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Check auth
  useEffect(() => {
    async function checkAuth() {
      try {
        const res = await fetch("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          setUser(data.user);
        }
      } catch {
        // guest
      } finally {
        setAuthChecking(false);
      }
    }
    checkAuth();
  }, []);

  // Initialize interactive pin placement map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    // Pre-fill from a dropped pin on the home map (?lat=&lng=).
    let initLat = latitude;
    let initLng = longitude;
    let hasDroppedPin = false;
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const pLat = parseFloat(params.get("lat") || "");
      const pLng = parseFloat(params.get("lng") || "");
      if (
        Number.isFinite(pLat) &&
        Number.isFinite(pLng) &&
        Math.abs(pLat) <= 90 &&
        Math.abs(pLng) <= 180
      ) {
        initLat = pLat;
        initLng = pLng;
        hasDroppedPin = true;
      }
    }

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: getDefaultMapStyle().styleUrl,
      center: [initLng, initLat],
      zoom: hasDroppedPin ? 12 : 5,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), "top-right");

    // Add initial draggable pin
    const marker = new maplibregl.Marker({ draggable: true, color: "#0d9488" })
      .setLngLat([initLng, initLat])
      .addTo(map);

    if (hasDroppedPin) {
      setLatitude(initLat);
      setLongitude(initLng);
      setHasPinned(true);
    }

    marker.on("dragend", () => {
      const lngLat = marker.getLngLat();
      setLatitude(parseFloat(lngLat.lat.toFixed(6)));
      setLongitude(parseFloat(lngLat.lng.toFixed(6)));
      setHasPinned(true);
    });

    // Click map to reposition pin
    map.on("click", (e) => {
      marker.setLngLat(e.lngLat);
      setLatitude(parseFloat(e.lngLat.lat.toFixed(6)));
      setLongitude(parseFloat(e.lngLat.lng.toFixed(6)));
      setHasPinned(true);
    });

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  // Geolocation helper
  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = parseFloat(pos.coords.latitude.toFixed(6));
        const lng = parseFloat(pos.coords.longitude.toFixed(6));
        setLatitude(lat);
        setLongitude(lng);
        setHasPinned(true);

        if (markerRef.current) {
          markerRef.current.setLngLat([lng, lat]);
        }
        if (mapRef.current) {
          mapRef.current.flyTo({ center: [lng, lat], zoom: 12 });
        }
      },
      (err) => {
        alert("Unable to fetch location: " + err.message);
      },
      { enableHighAccuracy: true }
    );
  };

  // Species live search
  useEffect(() => {
    if (!speciesSearch.trim()) {
      setSpeciesSearchResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setIsSearchingSpecies(true);
        const res = await fetch(`/api/species?q=${encodeURIComponent(speciesSearch.trim())}&limit=8`);
        if (res.ok) {
          const data = await res.json();
          setSpeciesSearchResults(data.species || []);
        }
      } catch (err) {
        console.error("Species search error:", err);
      } finally {
        setIsSearchingSpecies(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [speciesSearch]);

  const addSpecies = (spec: SpeciesOption) => {
    if (!selectedSpecies.some((s) => s.species_id === spec.species_id)) {
      setSelectedSpecies([...selectedSpecies, spec]);
    }
    setSpeciesSearch("");
    setSpeciesDropdownOpen(false);
  };

  const removeSpecies = (speciesId: string) => {
    setSelectedSpecies(selectedSpecies.filter((s) => s.species_id !== speciesId));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      router.push("/login?redirect=/add-spot");
      return;
    }

    if (!hasPinned) {
      setError("Please click on the map to place the exact location pin of the spot.");
      return;
    }

    if (selectedSpecies.length === 0) {
      setError("Please select at least one fish species caught or reported at this spot.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/spots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          waterBodyType,
          latitude,
          longitude,
          state: state.trim() || undefined,
          district: district.trim() || undefined,
          speciesIds: selectedSpecies.map((s) => s.species_id),
          coverImageUrl: coverImageUrl || undefined,
          images: coverImageUrl ? [coverImageUrl, ...additionalImages] : additionalImages,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to submit spot");
      }

      setSubmittedSpotSlug(data.spot?.slug || data.spot?.id || "");
      setSubmitSuccess(true);
    } catch (err: any) {
      setError(err.message || "Failed to submit spot");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col pb-20">
      <Navbar />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-6">
        {/* Auth prompt if not logged in */}
        {!authChecking && !user && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-600/40 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
              <p className="text-xs text-amber-800">
                You must be signed in to submit a fishing spot and earn contributor points.
              </p>
            </div>
            <button
              onClick={() => router.push("/login?redirect=/add-spot")}
              className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-900 text-xs font-bold shrink-0 transition-colors"
            >
              Sign In Now
            </button>
          </div>
        )}

        {/* Header */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 text-teal-600 text-xs font-bold uppercase tracking-wider">
            <Plus className="w-4 h-4" />
            <span>Community Cartography</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Add a Verified Fishing Spot
          </h1>
          <p className="text-xs text-slate-500">
            Every submission earns <span className="font-bold text-teal-700">+2 points</span> immediately and <span className="font-bold text-teal-700">+25 points</span> once verified by our moderation team.
          </p>
        </div>

        {submitSuccess ? (
          <div className="bg-white border border-slate-200 rounded-3xl p-8 text-center flex flex-col items-center gap-4 max-w-lg mx-auto shadow-lg animate-in zoom-in-95 duration-200">
            <div className="w-16 h-16 rounded-full bg-teal-50 text-teal-600 flex items-center justify-center border-2 border-teal-300">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <h2 className="text-xl font-bold text-slate-900">Spot Submitted for Review!</h2>
            <div className="p-4 rounded-2xl bg-slate-100/80 border border-slate-200 text-xs text-slate-600 text-left space-y-2">
              <p>
                <strong className="text-teal-600">Current Status:</strong> <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-bold border border-amber-200">Pending Admin Approval</span>
              </p>
              <p>
                Your submission is safely queued. Once our administrative team verifies the GPS coordinates and water category, it will appear publicly on the interactive map for all Indian anglers!
              </p>
              <p className="text-[11px] text-slate-500">
                You can track its status anytime under <strong className="text-slate-900">My Spots</strong>.
              </p>
            </div>

            <div className="flex items-center gap-3 pt-2 w-full">
              <button
                onClick={() => router.push("/my-spots")}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
              >
                Go to My Spots
              </button>
              <button
                onClick={() => router.push("/")}
                className="flex-1 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold shadow-lg transition-colors"
              >
                Return to Map
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-6">
            {error && (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Step 1: Map Pin Placement */}
            <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-md flex flex-col gap-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-teal-600" />
                    1. Mark Exact Coordinates on Map
                  </h2>
                  <p className="text-xs text-slate-500">
                    Click anywhere on the map or drag the teal pin directly over the fishing spot.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleUseMyLocation}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs font-semibold text-teal-700 self-start sm:self-auto transition-colors"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>Use My Location</span>
                </button>
              </div>

              {/* Map Canvas */}
              <div className="relative w-full h-64 sm:h-80 rounded-2xl overflow-hidden border border-slate-200">
                <div ref={mapContainerRef} className="w-full h-full" />
                <div className="absolute bottom-3 left-3 bg-white/90 backdrop-blur-md border border-slate-200 px-3 py-1.5 rounded-xl text-xs font-mono text-slate-600 flex items-center gap-2 shadow-lg">
                  <span className="w-2 h-2 rounded-full bg-teal-400 animate-pulse"></span>
                  <span>
                    Lat: {latitude.toFixed(5)}, Lng: {longitude.toFixed(5)}
                  </span>
                </div>
              </div>
            </div>

            {/* Step 2: Spot Details */}
            <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-md flex flex-col gap-4">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Droplets className="w-4 h-4 text-teal-600" />
                2. Spot Details & Water Body
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Fishing Spot Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Wainganga River Curve, Bheemeshwari Beat, Powai Point..."
                    className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-500 focus:outline-none focus:border-teal-300"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Water Body Type *
                  </label>
                  <select
                    value={waterBodyType}
                    onChange={(e) => setWaterBodyType(e.target.value)}
                    className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-teal-300"
                  >
                    {WATER_BODY_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    District
                  </label>
                  <input
                    type="text"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="e.g. Balaghat, Mandya, Pune..."
                    className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-500 focus:outline-none focus:border-teal-300"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    State / Union Territory
                  </label>
                  <input
                    type="text"
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    placeholder="e.g. Madhya Pradesh, Karnataka, West Bengal..."
                    className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-500 focus:outline-none focus:border-teal-300"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Description & Access Directions
                  </label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={4}
                    placeholder="Describe bank access, bottom structure (rocky, sandy, weedy), best fishing hours, recommended tackle or live baits..."
                    className="w-full bg-slate-100 border border-slate-200 rounded-xl p-3 text-xs text-slate-900 placeholder-slate-500 focus:outline-none focus:border-teal-300 resize-none"
                  />
                </div>
              </div>
            </div>

            {/* Step 3: Reported Fish Species */}
            <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-md flex flex-col gap-4">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Fish className="w-4 h-4 text-teal-600" />
                3. Reported Fish Species *
              </h2>
              <p className="text-xs text-slate-500">
                Select fish species known to inhabit or caught at this location. Search using common, local, or scientific names.
              </p>

              {/* Selected Species Chips */}
              <div className="flex flex-wrap gap-2">
                {selectedSpecies.map((s) => (
                  <span
                    key={s.species_id}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-teal-50 border border-teal-300 text-teal-700"
                  >
                    <Fish className="w-4 h-4 text-teal-600 shrink-0" />
                    <span>{s.common_name}</span>
                    <button
                      type="button"
                      onClick={() => removeSpecies(s.species_id)}
                      className="p-0.5 rounded-full hover:bg-teal-100 text-teal-600 hover:text-slate-900"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>

              {/* Search dropdown input */}
              <div className="relative">
                <input
                  type="text"
                  value={speciesSearch}
                  onChange={(e) => {
                    setSpeciesSearch(e.target.value);
                    setSpeciesDropdownOpen(true);
                  }}
                  onFocus={() => setSpeciesDropdownOpen(true)}
                  placeholder="Type to search central database (e.g. Rohu, Rui, Catla, Mahseer, Snakehead)..."
                  className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-500 focus:outline-none focus:border-teal-300"
                />
                {isSearchingSpecies && (
                  <Loader2 className="absolute right-3 top-3 w-4 h-4 animate-spin text-teal-600" />
                )}

                {speciesDropdownOpen && speciesSearchResults.length > 0 && (
                  <div className="absolute left-0 right-0 mt-1 max-h-56 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-lg z-50 divide-y divide-slate-200">
                    {speciesSearchResults.map((spec) => (
                      <button
                        key={spec.species_id}
                        type="button"
                        onClick={() => addSpecies(spec)}
                        className="w-full text-left px-3.5 py-2.5 hover:bg-slate-100 flex items-center justify-between group transition-colors"
                      >
                        <div>
                          <p className="font-bold text-slate-900 group-hover:text-teal-600 text-xs">
                            {spec.common_name}
                          </p>
                          <p className="text-[11px] text-slate-500 italic">
                            {spec.scientific_name}
                          </p>
                        </div>
                        <span className="text-xs text-teal-600 font-semibold">+ Add</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Step 4: Photo Upload */}
            <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-md flex flex-col gap-4">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Camera className="w-4 h-4 text-teal-600" />
                4. Spot & Scenery Photos
              </h2>
              <p className="text-xs text-slate-500">
                Clear photos of the waterbody and access points help moderators verify and approve the spot quickly.
              </p>

              <ImageUploader
                label="Primary Cover Photo"
                onUploadComplete={(url) => setCoverImageUrl(url)}
              />
            </div>

            {/* Submit button */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => router.back()}
                className="px-5 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-600 text-xs font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-lg flex items-center gap-2 transition-all"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Submitting Spot...</span>
                  </>
                ) : (
                  <span>Submit for Verification</span>
                )}
              </button>
            </div>
          </form>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
