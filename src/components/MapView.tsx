"use client";

import React, { useEffect, useRef, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

// Configure MapLibre Web Worker to load from public directory
if (typeof window !== "undefined") {
  maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");
}
import {
  Search,
  SlidersHorizontal,
  Compass,
  Layers,
  MapPin,
  Fish,
  RotateCcw,
  Navigation,
  List,
  Map as MapIcon,
  X,
  Droplets,
  Loader2,
  AlertCircle,
  Key,
  RefreshCw,
  ExternalLink,
  ShieldAlert,
  Satellite,
  Mountain,
  Waves,
  Globe,
  Sun,
  Wrench,
  ArrowRight,
  Plus,
  Copy,
  Check,
} from "lucide-react";
import SpotPreviewCard, { SpotPreviewData } from "./SpotPreviewCard";
import {
  INDIA_MAP_CENTER,
  INDIA_DEFAULT_ZOOM,
  getMapStyles,
  getDefaultMapStyle,
  getMapTilerKey,
  hasValidMapTilerKey,
  FALLBACK_STYLE,
  MapStyleOption,
  MapStyleIcon,
  APP_BRANDING,
} from "@/lib/map-config";
import { WATER_BODY_TYPES } from "@/lib/constants";

// Basemap style switcher icons (custom SVG icons — no emojis anywhere)
const STYLE_ICONS: Record<MapStyleIcon, React.ComponentType<{ className?: string }>> = {
  map: MapIcon,
  sun: Sun,
  satellite: Satellite,
  layers: Layers,
  globe: Globe,
  mountain: Mountain,
  navigation: Navigation,
  waves: Waves,
};

function StyleIcon({ icon }: { icon: MapStyleIcon }) {
  const Icon = STYLE_ICONS[icon] || MapIcon;
  return <Icon className="w-4 h-4 text-teal-600 shrink-0" />;
}

interface SpeciesOption {
  species_id: string;
  common_name: string;
  scientific_name: string;
  primary_image?: string;
}

export default function MapView() {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const isInitializingRef = useRef(false);

  // Latest spots, always current. The map lifecycle must NOT depend on
  // React state: it used to (via setupMapLayers), so every spot fetch
  // destroyed and re-created the whole map, and two overlapping async
  // inits could each create a Map in the same container — the top canvas
  // randomly being the one bound to a stale empty-spots closure, so the
  // markers never painted even though the data had loaded.
  const spotsRef = useRef<SpotPreviewData[]>([]);

  // Runtime MapTiler Key & Style State
  const [activeKey, setActiveKey] = useState<string>(() => getMapTilerKey());
  const mapStyles = getMapStyles(activeKey);
  const [currentStyle, setCurrentStyle] = useState<MapStyleOption>(getDefaultMapStyle(activeKey));

  // Style at init time, read via ref so init stays stable.
  const currentStyleRef = useRef<MapStyleOption>(currentStyle);
  // Generation token: only the newest init run may create the map, so a
  // stale in-flight init can never drop a second map into the container.
  const initRunRef = useRef(0);
  useEffect(() => {
    currentStyleRef.current = currentStyle;
  }, [currentStyle]);

  // Diagnostic & Error State
  const [mapTilerError, setMapTilerError] = useState<{
    status?: number;
    message: string;
    details?: string;
  } | null>(null);
  const [containerSize, setContainerSize] = useState<{ width: number; height: number }>({ width: 0, height: 0 });
  const [isStyleLoaded, setIsStyleLoaded] = useState(false);
  const [tempKeyInput, setTempKeyInput] = useState("");
  // Shown when the map fell back to the free CARTO Voyager basemap
  // because the MapTiler key is restricted/invalid.
  const [fallbackNotice, setFallbackNotice] = useState(false);

  // Map Data & Interaction State
  const [spots, setSpots] = useState<SpotPreviewData[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSpot, setSelectedSpot] = useState<SpotPreviewData | null>(null);

  // Long-press dropped pin (Google Maps style): hold on the map to drop a
  // pin and get options (Add Spot here, Directions, Copy coordinates).
  const [droppedPin, setDroppedPin] = useState<{ lng: number; lat: number } | null>(null);
  const [copiedCoords, setCopiedCoords] = useState(false);
  // Place search (cities, villages, places) in the main search box.
  const [placeResults, setPlaceResults] = useState<
    Array<{ name: string; display: string; lng: number; lat: number }>
  >([]);
  const [isSearchingPlaces, setIsSearchingPlaces] = useState(false);
  const [placeDropdownOpen, setPlaceDropdownOpen] = useState(false);
  const pinMarkerRef = useRef<maplibregl.Marker | null>(null);
  const suppressClickUntilRef = useRef(0);
  const didDropRef = useRef(false);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressStartRef = useRef<{ x: number; y: number } | null>(null);
  const [showListView, setShowListView] = useState(false);
  const [styleMenuOpen, setStyleMenuOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [isLocating, setIsLocating] = useState(false);

  // Filters State
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedWaterBody, setSelectedWaterBody] = useState("");
  const [selectedState, setSelectedState] = useState("");
  const [selectedSpecies, setSelectedSpecies] = useState<SpeciesOption | null>(null);

  // Species Search Dropdown State
  const [speciesSearchQuery, setSpeciesSearchQuery] = useState("");
  const [speciesResults, setSpeciesResults] = useState<SpeciesOption[]>([]);
  const [isSearchingSpecies, setIsSearchingSpecies] = useState(false);
  const [speciesDropdownOpen, setSpeciesDropdownOpen] = useState(false);

  // Indian States
  const INDIAN_STATES = [
    "Andhra Pradesh",
    "Assam",
    "Bihar",
    "Goa",
    "Gujarat",
    "Himachal Pradesh",
    "Jammu & Kashmir",
    "Karnataka",
    "Kerala",
    "Madhya Pradesh",
    "Maharashtra",
    "Odisha",
    "Punjab",
    "Rajasthan",
    "Tamil Nadu",
    "Telangana",
    "Uttarakhand",
    "Uttar Pradesh",
    "West Bengal",
  ];

  // Update GeoJSON source. Stable (no state deps): the map lives longer
  // than any one render, and callers pass the data explicitly. Defined
  // BEFORE fetchSpots — fetchSpots calls it, so it must not sit below it
  // in the file (temporal dead zone: the deps array reads it at render).
  const updateMapData = useCallback((spotList: SpotPreviewData[]) => {
    const map = mapRef.current;
    if (!map) return;
    // NOTE: do NOT gate on map.isStyleLoaded() here. MapLibre's
    // Style.loaded() returns false while a newly-added source is still
    // in _updatedSources (pending worker init) — so a seed setData called
    // right after addSource would always be skipped and the source would
    // stay empty forever. setData is safe whenever the source exists.
    const source = map.getSource("spots-source") as maplibregl.GeoJSONSource | undefined;
    if (source) {
      const geojson: GeoJSON.FeatureCollection<GeoJSON.Point> = {
        type: "FeatureCollection",
        features: spotList.map((spot) => ({
          type: "Feature",
          geometry: {
            type: "Point",
            coordinates: [spot.longitude, spot.latitude],
          },
          properties: {
            id: spot.id,
            slug: spot.slug,
            name: spot.name,
            water_body_type: spot.water_body_type,
            state: spot.state || "",
            district: spot.district || "",
            cover_image_url: spot.cover_image_url || "",
            avg_rating: spot.avg_rating || 0,
            reviews_count: spot.reviews_count || 0,
            speciesJson: JSON.stringify(spot.species || []),
          },
        })),
      };
      source.setData(geojson);
    }
  }, []);

  // Fetch approved spots from API
  const fetchSpots = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set("search", searchQuery.trim());
      if (selectedWaterBody) params.set("waterBodyType", selectedWaterBody);
      if (selectedState) params.set("state", selectedState);
      if (selectedSpecies) params.set("speciesId", selectedSpecies.species_id);

      const res = await fetch(`/api/spots?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setSpots(data.spots || []);
        updateMapData(data.spots || []);
      }
    } catch (err) {
      console.error("Error loading spots:", err);
    } finally {
      setLoading(false);
    }
  }, [searchQuery, selectedWaterBody, selectedState, selectedSpecies, updateMapData]);

  // Setup layers on style load
  const setupMapLayers = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!map.getSource("spots-source")) {
      map.addSource("spots-source", {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          features: [],
        },
        cluster: true,
        clusterMaxZoom: 14,
        clusterRadius: 50,
      });

      // Cluster circle layer
      map.addLayer({
        id: "clusters",
        type: "circle",
        source: "spots-source",
        filter: ["has", "point_count"],
        paint: {
          "circle-color": [
            "step",
            ["get", "point_count"],
            "#0d9488",
            5,
            "#0f766e",
            15,
            "#14b8a6",
          ],
          "circle-radius": [
            "step",
            ["get", "point_count"],
            20,
            5,
            26,
            15,
            32,
          ],
          "circle-stroke-width": 3,
          "circle-stroke-color": "#ffffff",
        },
      });

      // Cluster count number
      map.addLayer({
        id: "cluster-count",
        type: "symbol",
        source: "spots-source",
        filter: ["has", "point_count"],
        layout: {
          "text-field": "{point_count_abbreviated}",
          "text-size": 13,
        },
        paint: {
          "text-color": "#ffffff",
        },
      });

      // Unclustered spot points
      map.addLayer({
        id: "unclustered-point-outer",
        type: "circle",
        source: "spots-source",
        filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-color": "#0d9488",
          "circle-radius": 12,
          "circle-stroke-width": 3,
          "circle-stroke-color": "#ffffff",
          "circle-opacity": 0.95,
        },
      });

      map.addLayer({
        id: "unclustered-point-inner",
        type: "circle",
        source: "spots-source",
        filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-color": "#ffffff",
          "circle-radius": 4,
        },
      });

      // Cluster click -> zoom in
      map.on("click", "clusters", async (e) => {
        if (Date.now() < suppressClickUntilRef.current) return;
        const features = map.queryRenderedFeatures(e.point, { layers: ["clusters"] });
        const clusterId = features[0]?.properties?.cluster_id;
        const source = map.getSource("spots-source") as maplibregl.GeoJSONSource;
        if (source && clusterId !== undefined) {
          try {
            const zoom = await source.getClusterExpansionZoom(clusterId);
            const coordinates = (features[0].geometry as GeoJSON.Point).coordinates;
            map.easeTo({
              center: coordinates as [number, number],
              zoom: zoom + 0.5,
              duration: 600,
            });
          } catch (err) {
            console.error("Cluster expansion error:", err);
          }
        }
      });

      // Single spot click -> select spot & open preview card
      map.on("click", "unclustered-point-outer", (e) => {
        if (Date.now() < suppressClickUntilRef.current) return;
        if (!e.features || !e.features[0]) return;
        const feature = e.features[0];
        const props = feature.properties as any;
        const coords = (feature.geometry as GeoJSON.Point).coordinates;

        let parsedSpecies = [];
        try {
          parsedSpecies = JSON.parse(props.speciesJson || "[]");
        } catch {}

        setSelectedSpot({
          id: props.id,
          slug: props.slug,
          name: props.name,
          water_body_type: props.water_body_type,
          latitude: coords[1],
          longitude: coords[0],
          state: props.state,
          district: props.district,
          cover_image_url: props.cover_image_url,
          avg_rating: Number(props.avg_rating),
          reviews_count: Number(props.reviews_count),
          species: parsedSpecies,
        });

        map.easeTo({
          center: [coords[0], coords[1]],
          zoom: Math.max(map.getZoom(), 8),
          duration: 500,
        });
      });

      map.on("mouseenter", "clusters", () => {
        map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", "clusters", () => {
        map.getCanvas().style.cursor = "";
      });
      map.on("mouseenter", "unclustered-point-outer", () => {
        map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", "unclustered-point-outer", () => {
        map.getCanvas().style.cursor = "";
      });
    }

    // Seed from the ref: at load time this runs with the latest spots,
    // whatever render the map was created from.
    updateMapData(spotsRef.current);
  }, [updateMapData]);

  // Pre-flight check MapTiler style URL before or during loading
  const testMapTilerStyle = useCallback(async (url: string) => {
    try {
      const res = await fetch(url);
      if (!res.ok) {
        const text = await res.text();
        return {
          ok: false,
          status: res.status,
          message: text || res.statusText,
        };
      }
      return { ok: true, status: 200, message: "OK" };
    } catch (e: any) {
      return { ok: false, status: 0, message: e.message || "Network Error" };
    }
  }, []);

  // Initialize MapLibre instance — STABLE (no state deps): the map is
  // created exactly once per mount. It used to depend on `spots` (via
  // setupMapLayers), so every spot fetch destroyed and re-created the map
  // (blank white reload on every filter change) and two overlapping async
  // inits could each create a Map in the same container — the top canvas
  // randomly being the stale empty-spots one, so markers never painted.
  // Drop a pin at a long-pressed point and open its options card.
  const dropPin = useCallback((lngLat: { lng: number; lat: number }) => {
    const map = mapRef.current;
    if (!map) return;
    didDropRef.current = true;
    const lng = parseFloat(lngLat.lng.toFixed(6));
    const lat = parseFloat(lngLat.lat.toFixed(6));
    setDroppedPin({ lng, lat });
    setCopiedCoords(false);
    setSelectedSpot(null);
    // Rose pin marker at the pressed point (distinct from the teal spot pins).
    if (pinMarkerRef.current) pinMarkerRef.current.remove();
    const el = document.createElement("div");
    el.style.width = "36px";
    el.style.height = "36px";
    el.style.cursor = "pointer";
    el.innerHTML =
      '<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="#e11d48" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3" fill="#ffffff" stroke="none"/></svg>';
    pinMarkerRef.current = new maplibregl.Marker({ element: el, anchor: "bottom" })
      .setLngLat([lng, lat])
      .addTo(map);
  }, []);

  const clearPin = useCallback(() => {
    if (pinMarkerRef.current) {
      pinMarkerRef.current.remove();
      pinMarkerRef.current = null;
    }
    setDroppedPin(null);
    setCopiedCoords(false);
  }, []);

  const copyCoords = useCallback(async () => {
    if (!droppedPin) return;
    try {
      await navigator.clipboard.writeText(
        `${droppedPin.lat.toFixed(5)}, ${droppedPin.lng.toFixed(5)}`
      );
      setCopiedCoords(true);
      setTimeout(() => setCopiedCoords(false), 2000);
    } catch {
      // Clipboard unavailable — the coordinates are shown as selectable text.
    }
  }, [droppedPin]);

  // Nearest approved spot to the dropped pin (haversine, from loaded spots).
  const nearestSpot = useMemo(() => {
    if (!droppedPin || spots.length === 0) return null;
    const toRad = (d: number) => (d * Math.PI) / 180;
    const R = 6371;
    let best: { spot: SpotPreviewData; km: number } | null = null;
    for (const s of spots) {
      const dLat = toRad(s.latitude - droppedPin.lat);
      const dLng = toRad(s.longitude - droppedPin.lng);
      const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(droppedPin.lat)) *
          Math.cos(toRad(s.latitude)) *
          Math.sin(dLng / 2) ** 2;
      const km = 2 * R * Math.asin(Math.sqrt(a));
      if (!best || km < best.km) best = { spot: s, km };
    }
    return best;
  }, [droppedPin, spots]);

  // Place search: cities, villages, places (Google Maps style). MapTiler
  // geocoding first (its key already ships with the map styles), Nominatim
  // (OpenStreetMap) as fallback.
  const geocodePlace = useCallback(async (q: string) => {
    // MapTiler sometimes returns the same place twice (place + locality
    // entries) — keep only the first row per identical name.
    const dedupe = (list: Array<{ name: string; display: string; lng: number; lat: number }>) => {
      const seen = new Set<string>();
      return list.filter((p) => {
        const k = `${p.display}|${p.name}`;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
    };
    const key = getMapTilerKey();
    if (key) {
      try {
        const res = await fetch(
          `https://api.maptiler.com/geocoding/${encodeURIComponent(q)}.json?key=${key}&country=in&limit=5&language=en`
        );
        if (res.ok) {
          const data = await res.json();
          const feats = (data.features || [])
            .map((f: any) => ({
              name: f.text || (f.place_name || "").split(",")[0] || q,
              display: f.place_name || "",
              lng: f.center?.[0],
              lat: f.center?.[1],
            }))
            .filter((p: any) => Number.isFinite(p.lng) && Number.isFinite(p.lat));
          if (feats.length > 0) return dedupe(feats);
        }
      } catch {
        // Fall through to Nominatim.
      }
    }
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(q)}&countrycodes=in&limit=5&addressdetails=1`
    );
    if (!res.ok) return [];
    const data = await res.json();
    return dedupe(
      (Array.isArray(data) ? data : [])
        .map((r: any) => ({
          name: (r.display_name || "").split(",")[0] || q,
          display: r.display_name || "",
          lng: parseFloat(r.lon),
          lat: parseFloat(r.lat),
        }))
        .filter((p: any) => p.name && Number.isFinite(p.lng) && Number.isFinite(p.lat))
    );
  }, []);

  // Debounced place lookup as the user types in the main search box.
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setPlaceResults([]);
      setPlaceDropdownOpen(false);
      return;
    }
    setPlaceDropdownOpen(true);
    const timer = setTimeout(async () => {
      setIsSearchingPlaces(true);
      try {
        setPlaceResults(await geocodePlace(q));
      } catch {
        setPlaceResults([]);
      } finally {
        setIsSearchingPlaces(false);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [searchQuery, geocodePlace]);

  // Tap a place result: fly there, drop a pin with options, and clear the
  // spot filter so all nearby spots stay visible.
  const selectPlace = useCallback(
    (place: { name: string; display: string; lng: number; lat: number }) => {
      setPlaceDropdownOpen(false);
      setSearchQuery("");
      const map = mapRef.current;
      if (map) {
        map.flyTo({ center: [place.lng, place.lat], zoom: 11, duration: 800 });
      }
      dropPin({ lng: place.lng, lat: place.lat });
    },
    [dropPin]
  );

  const initMapInstance = useCallback(async () => {
    if (!mapContainerRef.current) return;
    if (isInitializingRef.current || mapRef.current) return;

    const container = mapContainerRef.current;
    const rect = container.getBoundingClientRect();
    setContainerSize({ width: Math.round(rect.width), height: Math.round(rect.height) });

    if (rect.width === 0 || rect.height === 0) {
      setTimeout(() => {
        if (!mapRef.current && !isInitializingRef.current) {
          initMapInstance();
        }
      }, 50);
      return;
    }

    isInitializingRef.current = true;
    const runId = ++initRunRef.current;
    setMapTilerError(null);
    setIsStyleLoaded(false);

    // Style to use for this init (read via ref so init stays stable).
    let styleToUse = currentStyleRef.current;

    // Pre-flight network check for style URL (string styles only —
    // built-in object styles need no check).
    if (typeof styleToUse.styleUrl === "string") {
      const check = await testMapTilerStyle(styleToUse.styleUrl);
      // A newer init run superseded this one, or a map already exists —
      // do not create a second map in the container. (Do not touch
      // isInitializingRef here: the newer run owns it.)
      if (runId !== initRunRef.current || mapRef.current) return;
      if (!check.ok) {
        if (styleToUse.provider === "maptiler") {
          // MapTiler key restricted/invalid — fall back to the free CARTO
          // Voyager basemap in this same init instead of re-running init.
          setFallbackNotice(true);
          setCurrentStyle(FALLBACK_STYLE);
          styleToUse = FALLBACK_STYLE;
        } else {
          isInitializingRef.current = false;
          setMapTilerError({
            status: check.status,
            message: check.message,
            details: "Failed to connect to the basemap server.",
          });
          return;
        }
      }
    }

    try {
      // Final guard: never create a second map in the container.
      if (runId !== initRunRef.current || mapRef.current) return;
      const map = new maplibregl.Map({
        container: mapContainerRef.current,
        style: styleToUse.styleUrl,
        center: INDIA_MAP_CENTER,
        zoom: INDIA_DEFAULT_ZOOM,
        attributionControl: false,
      });

      map.addControl(
        new maplibregl.NavigationControl({ showCompass: true, visualizePitch: true }),
        "top-right"
      );

      map.addControl(
        new maplibregl.AttributionControl({
          compact: false,
          customAttribution: APP_BRANDING.attribution,
        }),
        "bottom-right"
      );

      map.on("load", () => {
        setIsStyleLoaded(true);
        map.resize();
        setupMapLayers();
      });

      map.on("error", (e) => {
        console.error("MapLibre runtime error:", e);
        if (e.error?.message?.includes("403") || e.error?.message?.includes("Key usage")) {
          setMapTilerError({
            status: 403,
            message: e.error.message,
            details: "MapTiler key usage restricted. Verify allowed origins in your MapTiler account.",
          });
        }
      });

      mapRef.current = map;
      // Debug hook (read-only handle for verification tooling): the live
      // MapLibre instance, so marker sources/layers can be inspected.
      if (typeof window !== "undefined") {
        (window as unknown as { __fishmap?: maplibregl.Map }).__fishmap = map;
      }

      // Long-press (Google Maps style): hold on the map to drop a pin.
      // Right-click (desktop) does the same via contextmenu.
      map.on("contextmenu", (e) => {
        e.preventDefault();
        dropPin(e.lngLat);
      });
      const canvas = map.getCanvas();
      const startLongPress = (e: PointerEvent) => {
        // Primary button / touch only — right-click uses contextmenu above.
        if (e.pointerType === "mouse" && e.button !== 0) return;
        longPressStartRef.current = { x: e.clientX, y: e.clientY };
        if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = setTimeout(() => {
          const start = longPressStartRef.current;
          if (!start) return;
          const rect = canvas.getBoundingClientRect();
          dropPin(map.unproject([start.x - rect.left, start.y - rect.top]));
          longPressStartRef.current = null;
        }, 550);
      };
      const cancelLongPress = (e: PointerEvent) => {
        if (!longPressStartRef.current) return;
        const dx = e.clientX - longPressStartRef.current.x;
        const dy = e.clientY - longPressStartRef.current.y;
        if (Math.hypot(dx, dy) > 12) {
          if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
          longPressStartRef.current = null;
        }
      };
      const endLongPress = () => {
        if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
        // The tap MapLibre fires right after a long-press must not
        // immediately close the card (or open the spot under the pin).
        if (didDropRef.current) {
          suppressClickUntilRef.current = Date.now() + 500;
          didDropRef.current = false;
        }
        longPressStartRef.current = null;
      };
      canvas.addEventListener("pointerdown", startLongPress);
      canvas.addEventListener("pointermove", cancelLongPress);
      canvas.addEventListener("pointerup", endLongPress);
      canvas.addEventListener("pointercancel", endLongPress);
      // Tap elsewhere on the map closes the dropped-pin card and the place results.
      map.on("click", () => {
        if (Date.now() < suppressClickUntilRef.current) return;
        clearPin();
        setPlaceDropdownOpen(false);
      });
    } catch (err: any) {
      console.error("Map initialization exception:", err);
      setMapTilerError({
        message: err.message || "Failed to initialize MapLibre GL",
      });
    } finally {
      isInitializingRef.current = false;
    }
    // setupMapLayers + testMapTilerStyle are both stable (empty deps),
    // so this init callback is stable too and the mount effect runs once.
  }, [setupMapLayers, testMapTilerStyle, dropPin, clearPin]);

  // Mount effect & ResizeObserver
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) return;

    // Initialize map immediately on mount
    initMapInstance();

    const handleResize = () => {
      if (mapRef.current) {
        mapRef.current.resize();
      } else if (!isInitializingRef.current) {
        initMapInstance();
      }
    };

    window.addEventListener("resize", handleResize);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => {
        handleResize();
      });
      if (container.parentElement) {
        resizeObserver.observe(container.parentElement);
      }
      resizeObserver.observe(container);
    }

    return () => {
      window.removeEventListener("resize", handleResize);
      if (resizeObserver) resizeObserver.disconnect();
      // Invalidate any in-flight init so it cannot create a map after unmount.
      initRunRef.current++;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      isInitializingRef.current = false;
      if (typeof window !== "undefined") {
        delete (window as unknown as { __fishmap?: maplibregl.Map }).__fishmap;
      }
    };
  }, [initMapInstance]);

  // Switch style
  const switchMapStyle = async (styleOption: MapStyleOption) => {
    setStyleMenuOpen(false);

    const map = mapRef.current;
    if (!map) {
      setCurrentStyle(styleOption);
      initMapInstance();
      return;
    }

    setMapTilerError(null);
    if (typeof styleOption.styleUrl === "string") {
      const check = await testMapTilerStyle(styleOption.styleUrl);
      if (!check.ok) {
        if (styleOption.provider === "maptiler") {
          // Requested MapTiler style is blocked — switch to the free
          // fallback basemap directly without tearing the map down.
          setFallbackNotice(true);
          setCurrentStyle(FALLBACK_STYLE);
          map.setStyle(FALLBACK_STYLE.styleUrl);
          map.once("style.load", () => {
            setupMapLayers();
          });
          return;
        }
        setMapTilerError({
          status: check.status,
          message: check.message,
          details: "MapTiler returned an error for this style URL.",
        });
        return;
      }
    }

    setCurrentStyle(styleOption);
    setFallbackNotice(false);
    map.setStyle(styleOption.styleUrl);
    map.once("style.load", () => {
      setupMapLayers();
    });
  };

  // Reset to India
  const resetIndiaView = () => {
    const map = mapRef.current;
    if (!map) return;
    map.flyTo({
      center: INDIA_MAP_CENTER,
      zoom: INDIA_DEFAULT_ZOOM,
      duration: 1000,
    });
  };

  // Near Me Geolocation
  const handleNearMe = () => {
    setGeoError(null);
    if (!navigator.geolocation) {
      setGeoError("Geolocation is not supported by your browser.");
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocating(false);
        const { latitude, longitude } = pos.coords;
        const map = mapRef.current;
        if (!map) return;

        map.flyTo({
          center: [longitude, latitude],
          zoom: 10,
          duration: 1200,
        });

        new maplibregl.Popup({ closeButton: false, offset: 10 })
          .setLngLat([longitude, latitude])
          .setHTML(
            '<div style="display:flex;align-items:center;gap:4px;padding:4px 8px;font-size:12px;font-weight:600;color:#115e59"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#0f766e" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg>You are here</div>'
          )
          .addTo(map);
      },
      (err) => {
        setIsLocating(false);
        if (err.code === 1) {
          setGeoError("Location permission denied. Please allow location access in your browser.");
        } else {
          setGeoError("Unable to retrieve your location at this time.");
        }
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  // Live species search with ranking priority
  useEffect(() => {
    if (!speciesSearchQuery.trim()) {
      setSpeciesResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setIsSearchingSpecies(true);
        const res = await fetch(
          `/api/species?q=${encodeURIComponent(speciesSearchQuery.trim())}&limit=8`
        );
        if (res.ok) {
          const data = await res.json();
          setSpeciesResults(data.species || []);
        }
      } catch (err) {
        console.error("Species search error:", err);
      } finally {
        setIsSearchingSpecies(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [speciesSearchQuery]);

  // Trigger search on filter change
  useEffect(() => {
    fetchSpots();
  }, [fetchSpots]);

  // Keep the live map's data in sync with state. The map is created once
  // and never re-created for data changes, so spots must be pushed in —
  // filtering/searching now only updates the source, never the map.
  useEffect(() => {
    spotsRef.current = spots;
    updateMapData(spots);
  }, [spots, updateMapData]);

  const activeFiltersCount =
    (selectedWaterBody ? 1 : 0) +
    (selectedState ? 1 : 0) +
    (selectedSpecies ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0);

  const clearAllFilters = () => {
    setSearchQuery("");
    setSelectedWaterBody("");
    setSelectedState("");
    setSelectedSpecies(null);
    setSpeciesSearchQuery("");
  };

  // Apply custom key from runtime tester
  const handleApplyCustomKey = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tempKeyInput.trim()) return;
    const newKey = tempKeyInput.trim();
    setActiveKey(newKey);
    const newStyles = getMapStyles(newKey);
    setCurrentStyle(newStyles[0]);
    // Switch the live map to the first style of the new key (init no
    // longer re-runs on style change, by design).
    switchMapStyle(newStyles[0]);
    setMapTilerError(null);
    setFallbackNotice(false);
    setTempKeyInput("");
  };

  // The root must NOT use h-full: <main> is a flex item whose height is
  // flex-determined (indefinite for percentage resolution), so height:100%
  // collapsed to 0px, the map container measured 0x0, init retried forever
  // and the whole home page rendered blank. flex-1 sizes the root from the
  // flex layout instead, so it genuinely fills <main>.
  return (
    <div className="relative w-full flex-1 min-h-0 overflow-hidden bg-slate-50 flex flex-col md:flex-row">
      {/* Search & Filter Bar Floating over Map */}
      <div className="absolute top-4 left-3 right-3 md:left-6 md:right-auto md:w-[480px] z-20 flex flex-col gap-2 pointer-events-auto">
        {/* Main Search Input */}
        <div className="bg-white/90 backdrop-blur-md border border-slate-200/80 rounded-2xl shadow-lg p-2 flex items-center gap-2">
          <div className="pl-2 text-teal-600">
            <Search className="w-5 h-5" />
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => {
              if (placeResults.length > 0) setPlaceDropdownOpen(true);
            }}
            placeholder="Search places, spots, rivers"
            className="w-full bg-transparent text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="p-1 rounded-full text-slate-500 hover:text-slate-900"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          {/* Filter Toggle Button */}
          <button
            onClick={() => {
              setFiltersOpen(!filtersOpen);
              setStyleMenuOpen(false);
            }}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              filtersOpen || activeFiltersCount > 0
                ? "bg-teal-700 text-white shadow-md"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Filters</span>
            {activeFiltersCount > 0 && (
              <span className="w-4 h-4 rounded-full bg-white text-teal-700 text-[10px] font-extrabold flex items-center justify-center">
                {activeFiltersCount}
              </span>
            )}
          </button>
        </div>

        {/* Place results (cities, villages, places) for the search box */}
        {placeDropdownOpen && (placeResults.length > 0 || isSearchingPlaces) && (
          <div className="bg-white/95 backdrop-blur-md border border-slate-200 rounded-2xl shadow-lg overflow-hidden animate-in slide-in-from-top-2 duration-150">
            {isSearchingPlaces && placeResults.length === 0 && (
              <div className="px-3 py-2.5 text-xs text-slate-500 flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-600" />
                Searching places...
              </div>
            )}
            {placeResults.map((p) => (
              <button
                key={`${p.lat},${p.lng}`}
                type="button"
                onClick={() => selectPlace(p)}
                className="w-full text-left px-3 py-2.5 hover:bg-slate-100 flex items-center gap-2.5 border-t border-slate-100 first:border-t-0"
              >
                <MapPin className="w-4 h-4 text-teal-600 shrink-0" />
                <span className="min-w-0">
                  <span className="block text-xs font-bold text-slate-900 truncate">{p.name}</span>
                  <span className="block text-[11px] text-slate-500 truncate">{p.display}</span>
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Selected Species Chip if active */}
        {selectedSpecies && (
          <div className="flex items-center justify-between bg-teal-50/90 border border-teal-300/70 text-teal-700 px-3 py-1.5 rounded-xl text-xs backdrop-blur-md shadow-lg animate-in fade-in duration-150">
            <div className="flex items-center gap-2 truncate">
              <Fish className="w-4 h-4 text-teal-600 shrink-0" />
              <span className="font-bold truncate">{selectedSpecies.common_name}</span>
              <span className="text-teal-600 italic text-[11px] truncate hidden sm:inline">
                ({selectedSpecies.scientific_name})
              </span>
            </div>
            <button
              onClick={() => setSelectedSpecies(null)}
              className="p-1 hover:text-slate-900"
              title="Remove species filter"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Collapsible Filter Panel */}
        {filtersOpen && (
          <div className="bg-white/95 backdrop-blur-md border border-slate-200 rounded-2xl shadow-lg p-4 text-xs text-slate-700 flex flex-col gap-3 animate-in slide-in-from-top-2 duration-150">
            {/* Filter by Fish Species */}
            <div className="relative">
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center gap-1">
                <Fish className="w-3 h-3 text-teal-600" />
                Fish Species
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={speciesSearchQuery}
                  onChange={(e) => {
                    setSpeciesSearchQuery(e.target.value);
                    setSpeciesDropdownOpen(true);
                  }}
                  onFocus={() => setSpeciesDropdownOpen(true)}
                  placeholder="Type fish name..."
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-teal-300"
                />
                {isSearchingSpecies && (
                  <Loader2 className="absolute right-3 top-2.5 w-3.5 h-3.5 animate-spin text-teal-600" />
                )}
              </div>

              {speciesDropdownOpen && speciesResults.length > 0 && (
                <div className="absolute left-0 right-0 mt-1 max-h-48 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-lg z-50 divide-y divide-slate-200">
                  {speciesResults.map((spec) => (
                    <button
                      key={spec.species_id}
                      type="button"
                      onClick={() => {
                        setSelectedSpecies(spec);
                        setSpeciesDropdownOpen(false);
                        setSpeciesSearchQuery("");
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-slate-100 flex items-center justify-between group transition-colors"
                    >
                      <div>
                        <p className="font-bold text-slate-900 group-hover:text-teal-600 text-xs">
                          {spec.common_name}
                        </p>
                        <p className="text-[11px] text-slate-500 italic">
                          {spec.scientific_name}
                        </p>
                      </div>
                      <span className="text-[10px] text-teal-600 font-medium">Select</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Filter by Water Body */}
            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center gap-1">
                <Droplets className="w-3 h-3 text-teal-600" />
                Water Body Type
              </label>
              <select
                value={selectedWaterBody}
                onChange={(e) => setSelectedWaterBody(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-teal-300"
              >
                <option value="">All Water Body Types</option>
                {WATER_BODY_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            {/* Filter by State */}
            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center gap-1">
                <MapPin className="w-3 h-3 text-amber-600" />
                State / Region
              </label>
              <select
                value={selectedState}
                onChange={(e) => setSelectedState(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-teal-300"
              >
                <option value="">All Indian States</option>
                {INDIAN_STATES.map((state) => (
                  <option key={state} value={state}>
                    {state}
                  </option>
                ))}
              </select>
            </div>

            {activeFiltersCount > 0 && (
              <button
                onClick={clearAllFilters}
                className="w-full mt-1 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-semibold transition-colors"
              >
                Reset
              </button>
            )}
          </div>
        )}

        {/* Geolocation Error Alert */}
        {geoError && (
          <div className="bg-rose-950/90 border border-rose-200 text-rose-700 px-3 py-2 rounded-xl text-xs flex items-center justify-between backdrop-blur-md shadow-lg">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{geoError}</span>
            </div>
            <button onClick={() => setGeoError(null)} className="p-1 hover:text-slate-900">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Free-basemap notice (shown when MapTiler key is restricted) */}
      {fallbackNotice && (
        <div className="absolute top-[4.5rem] left-3 right-3 md:left-6 md:right-auto md:w-[480px] z-20 flex items-center gap-2 bg-amber-50 backdrop-blur-md border border-amber-200 rounded-xl px-3 py-2 shadow-md pointer-events-auto">
          <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
          <p className="flex-1 text-[11px] leading-snug text-amber-800">
            Free OpenStreetMap basemap in use — the MapTiler key is restricted, so satellite
            styles are unavailable. Add a valid key in the style menu to restore them.
          </p>
          <button
            type="button"
            onClick={() => setFallbackNotice(false)}
            className="shrink-0 p-1 rounded-lg text-amber-700 hover:text-slate-900 hover:bg-amber-100"
            aria-label="Dismiss notice"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Floating Action Controls on Map (Top Right) — hidden on mobile while the filter panel is open, so they never overlap it.
          top-32 (not top-20): the MapLibre zoom/compass group occupies the top-right corner down to ~97px, so the stack must start below it or it covers the compass button. */}
      <div className={`absolute top-32 right-5 z-20 flex-col gap-2 pointer-events-auto ${filtersOpen ? "hidden md:flex" : "flex"}`}>
        {/* Near Me Button */}
        <button
          onClick={handleNearMe}
          disabled={isLocating}
          title="Find fishing spots near my location"
          className="w-10 h-10 rounded-xl bg-white/90 hover:bg-white border border-slate-200 text-slate-700 hover:text-teal-600 flex items-center justify-center shadow-lg backdrop-blur-md transition-colors"
        >
          {isLocating ? (
            <Loader2 className="w-5 h-5 animate-spin text-teal-600" />
          ) : (
            <Navigation className="w-5 h-5" />
          )}
        </button>

        {/* Reset India View */}
        <button
          onClick={resetIndiaView}
          title="Reset to whole India map"
          className="w-10 h-10 rounded-xl bg-white/90 hover:bg-white border border-slate-200 text-slate-700 hover:text-teal-600 flex items-center justify-center shadow-lg backdrop-blur-md transition-colors"
        >
          <RotateCcw className="w-5 h-5" />
        </button>

        {/* Map Layers / Style Switcher — hidden when no styles are offered */}
        {mapStyles.length > 0 && (
        <div className="relative">
          <button
            onClick={() => setStyleMenuOpen(!styleMenuOpen)}
            title="Change basemap style"
            className="w-10 h-10 rounded-xl bg-white/90 hover:bg-white border border-slate-200 text-slate-700 hover:text-teal-600 flex items-center justify-center shadow-lg backdrop-blur-md transition-colors"
          >
            <Layers className="w-5 h-5" />
          </button>

          {styleMenuOpen && (
            <div className="absolute right-12 top-0 w-64 bg-white/95 border border-slate-200 rounded-2xl shadow-lg p-2 z-30 text-xs text-slate-900 divide-y divide-slate-200">
              <div className="px-2 py-1.5 font-bold text-slate-500 uppercase tracking-wider text-[10px]">
                Basemaps
              </div>
              <div className="py-1 flex flex-col gap-1">
                {mapStyles.map((style) => (
                  <button
                    key={style.id}
                    onClick={() => switchMapStyle(style)}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors ${
                      currentStyle.id === style.id
                        ? "bg-teal-700/30 text-teal-700 border border-teal-300"
                        : "hover:bg-slate-100 text-slate-600"
                    }`}
                  >
                    <StyleIcon icon={style.icon} />
                    <span className="font-semibold text-xs">{style.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        )}

        {/* Toggle List / Map view on mobile */}
        <button
          onClick={() => setShowListView(!showListView)}
          title="Toggle Spots List View"
          className="w-10 h-10 rounded-xl bg-white/90 hover:bg-white border border-slate-200 text-slate-700 hover:text-teal-600 flex items-center justify-center shadow-lg backdrop-blur-md transition-colors md:hidden"
        >
          {showListView ? <MapIcon className="w-5 h-5" /> : <List className="w-5 h-5" />}
        </button>
      </div>

      {/* Spots Count Badge in Bottom-Center — bottom-36 on mobile so it clears the raised Add Spot button in the bottom nav; on desktop raised to bottom-14 (1 Dec 2026 fix) so it no longer covers map place labels near the bottom edge. Hidden while the dropped-pin card is open. */}
      {!droppedPin && (
      <div className="absolute bottom-36 md:bottom-14 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
        <div className="bg-white/90 backdrop-blur-md border border-slate-200 px-3.5 py-1.5 rounded-full text-xs font-semibold text-slate-700 shadow-md flex items-center gap-2">
          {loading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-600" />
          ) : (
            <>
              <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse"></span>
              <span>
                {spots.length} {spots.length === 1 ? "Spot" : "Spots"}
              </span>
            </>
          )}
        </div>
      </div>
      )}

      {/* Main Map Container Wrapper */}
      <div className="absolute inset-0 w-full h-full">
        {/* Actual Map Canvas Div */}
        <div
          ref={mapContainerRef}
          style={{ width: "100%", height: "100%" }}
          className={`w-full h-full z-0 ${showListView ? "hidden md:block" : "block"}`}
        />

        {/* Runtime MapTiler Error / Diagnostic Banner */}
        {mapTilerError && (
          <div className="absolute inset-0 z-20 flex items-center justify-center p-4 pt-20 pb-20 overflow-y-auto bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="my-auto bg-white border border-amber-300 rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-lg text-slate-900 flex flex-col gap-4">
              <div className="flex items-center gap-3 text-amber-600">
                <div className="w-10 h-10 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center">
                  <ShieldAlert className="w-6 h-6 text-amber-600" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900">MapTiler Key Restricted</h3>
                  <span className="text-[11px] text-amber-700 font-mono">
                    HTTP {mapTilerError.status || 403} Forbidden
                  </span>
                </div>
              </div>

              {/* Exact Error Response */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-rose-600 space-y-1">
                <p className="font-bold text-slate-500 text-[10px] uppercase">MapTiler Server Response:</p>
                <p className="break-all">{mapTilerError.message}</p>
              </div>

              {/* Diagnosis Details */}
              <p className="text-xs text-slate-600 leading-relaxed">
                {mapTilerError.details ||
                  "The MapTiler Cloud key in your environment is currently restricted by domain/origin rules or quota."}
              </p>

              {/* How to Fix Checklist */}
              <div className="p-3 rounded-xl bg-slate-100/80 border border-slate-200/80 text-[11px] text-slate-600 space-y-1.5">
                <p className="font-bold text-teal-600 text-xs flex items-center gap-1">
                  <Wrench className="w-3.5 h-3.5 text-teal-600" /> To make Satellite/Hybrid map render:
                </p>
                <ol className="list-decimal list-inside space-y-1 pl-1 text-slate-600">
                  <li>
                    Open{" "}
                    <a
                      href="https://cloud.maptiler.com/account/keys/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-teal-600 underline inline-flex items-center gap-0.5 font-bold"
                    >
                      cloud.maptiler.com/account/keys <ExternalLink className="w-3 h-3" />
                    </a>
                  </li>
                  <li>In your key settings, add <code className="bg-slate-100 px-1 py-0.5 rounded text-amber-700">localhost:3000</code> to Allowed Origins (or remove origin restriction).</li>
                  <li>Paste your unrestricted key below or save it to <code className="bg-slate-100 px-1 py-0.5 rounded text-teal-700">.env.local</code>.</li>
                </ol>
              </div>

              {/* Runtime Key Tester Input */}
              <form onSubmit={handleApplyCustomKey} className="flex flex-col gap-2 pt-1">
                <label className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
                  <Key className="w-3.5 h-3.5 text-teal-600" />
                  Test with another MapTiler Key directly in browser:
                </label>
                <div className="flex gap-2">
                  <input
                    type="password"
                    value={tempKeyInput}
                    onChange={(e) => setTempKeyInput(e.target.value)}
                    placeholder="Paste un-restricted MapTiler API key..."
                    className="flex-1 bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder-slate-500 focus:outline-none focus:border-teal-300 font-mono"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs shadow-md flex items-center gap-1 shrink-0 transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Apply</span>
                  </button>
                </div>
              </form>

              {/* Retry current key */}
              <div className="flex items-center justify-between pt-2 border-t border-slate-200/80 text-[11px] text-slate-500">
                <span>Canvas Size: {containerSize.width} × {containerSize.height}px</span>
                <button
                  type="button"
                  onClick={() => initMapInstance()}
                  className="font-bold text-teal-600 hover:text-teal-700 transition-colors flex items-center gap-1"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Retry MapTiler</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Selected Spot Preview Card / Bottom Drawer */}
      <SpotPreviewCard
        spot={selectedSpot}
        onClose={() => setSelectedSpot(null)}
      />

      {/* Long-press dropped pin card (Google Maps style) */}
      {droppedPin && (
        <div className="absolute left-3 right-3 md:left-6 md:right-auto md:w-[420px] bottom-36 md:bottom-6 z-30 bg-white border border-slate-200 rounded-2xl shadow-xl p-4 flex flex-col gap-3 animate-in slide-in-from-bottom-2 duration-150">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-8 h-8 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4 text-rose-600" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900">Dropped pin</p>
                <p className="text-[11px] text-slate-500 font-mono truncate">
                  {droppedPin.lat.toFixed(5)}, {droppedPin.lng.toFixed(5)}
                </p>
              </div>
            </div>
            <button
              onClick={clearPin}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 shrink-0"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {nearestSpot && (
            <button
              type="button"
              onClick={() => {
                const s = nearestSpot.spot;
                const map = mapRef.current;
                clearPin();
                setSelectedSpot(s);
                if (map) {
                  map.flyTo({
                    center: [s.longitude, s.latitude],
                    zoom: Math.max(map.getZoom(), 10),
                    duration: 600,
                  });
                }
              }}
              className="w-full text-left px-3 py-2 rounded-xl bg-teal-50 border border-teal-200 text-xs text-teal-800 hover:bg-teal-100 transition-colors"
            >
              <span className="font-bold">Nearest spot: {nearestSpot.spot.name}</span>
              <span className="text-teal-600">
                {" "}
                •{" "}
                {nearestSpot.km < 1
                  ? `${Math.round(nearestSpot.km * 1000)} m away`
                  : `${nearestSpot.km.toFixed(1)} km away`}
              </span>
            </button>
          )}

          <div className="flex gap-2">
            <Link
              href={`/add-spot?lat=${droppedPin.lat.toFixed(6)}&lng=${droppedPin.lng.toFixed(6)}`}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold shadow-md transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Spot here</span>
            </Link>
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${droppedPin.lat},${droppedPin.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs font-semibold text-slate-700 transition-colors"
            >
              <Navigation className="w-3.5 h-3.5 text-teal-600" />
              <span>Directions</span>
            </a>
            <button
              type="button"
              onClick={copyCoords}
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs font-semibold text-slate-700 transition-colors"
            >
              {copiedCoords ? (
                <Check className="w-3.5 h-3.5 text-teal-600" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-teal-600" />
              )}
              <span>{copiedCoords ? "Copied" : "Copy"}</span>
            </button>
          </div>
        </div>
      )}

      {/* Side List View on Mobile Toggle or Split View */}
      {showListView && (
        <div className="md:hidden w-full flex-1 min-h-0 overflow-y-auto bg-slate-50 p-4 pb-24 z-20 space-y-3">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-teal-600" />
              Fishing Spots ({spots.length})
            </h2>
            <button
              onClick={() => setShowListView(false)}
              className="text-xs text-teal-600 font-semibold px-2 py-1 bg-white border border-slate-200 rounded-lg"
            >
              Back to Map
            </button>
          </div>

          {spots.map((spot) => (
            <div
              key={spot.id}
              onClick={() => {
                setSelectedSpot(spot);
                setShowListView(false);
                const map = mapRef.current;
                if (map) {
                  map.flyTo({
                    center: [spot.longitude, spot.latitude],
                    zoom: 11,
                  });
                }
              }}
              className="bg-white border border-slate-200 rounded-xl p-3 flex gap-3 cursor-pointer hover:border-slate-200 transition-colors"
            >
              <img
                src={
                  spot.cover_image_url ||
                  "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=400&q=80"
                }
                alt={spot.name}
                className="w-20 h-20 rounded-lg object-cover shrink-0"
              />
              <div className="flex flex-col justify-between flex-1 min-w-0">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 truncate">{spot.name}</h3>
                  <p className="text-xs text-slate-500 truncate">
                    {[spot.district, spot.state].filter(Boolean).join(", ")}
                  </p>
                </div>
                <div className="flex items-center justify-between text-xs pt-1">
                  <span className="text-[10px] bg-teal-50 text-teal-700 border border-teal-200 px-2 py-0.5 rounded-full font-medium">
                    {spot.water_body_type}
                  </span>
                  <span className="inline-flex items-center gap-1 text-teal-600 font-semibold text-xs">View Pin <ArrowRight className="w-3.5 h-3.5" /></span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
