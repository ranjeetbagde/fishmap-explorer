"use client";

import dynamic from "next/dynamic";
import Navbar from "@/components/Navbar";
import BottomNav from "@/components/BottomNav";

const MapView = dynamic(() => import("@/components/MapView"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex flex-col items-center justify-center bg-slate-50 text-teal-600 gap-3">
      <div className="w-8 h-8 border-2 border-teal-400 border-t-transparent rounded-full animate-spin" />
      <span className="text-xs text-slate-500 font-medium">
        Loading map...
      </span>
    </div>
  ),
});

export default function HomePage() {
  return (
    <div className="flex flex-col min-h-dvh bg-slate-50 text-slate-900 overflow-hidden">
      {/* Top Navigation */}
      <Navbar />

      {/* Main Interactive Map Product */}
      <main className="flex-1 relative w-full h-[calc(100dvh-4rem)] flex flex-col min-h-0">
        <MapView />
      </main>

      {/* Mobile App Bottom Navigation */}
      <BottomNav />
    </div>
  );
}
