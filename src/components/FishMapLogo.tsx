"use client";

import React from "react";

/**
 * FishMap logo v2 — leaping fish over a wave arc (concept #1, user-picked
 * 30 Nov 2026, replacing the pin-droplet v1).
 * Artwork is raster (AI-generated, white background removed to transparent):
 * - /logo-mark.png — mark only (fish + wave), transparent, 512x512
 * - /logo-lockup.png — full stacked lockup (mark + FishMap + INDIA), transparent
 * The wordmark in the horizontal lockup is HTML text (crisp at any size);
 * the stacked lockup uses the full lockup image. Wordmark reads
 * "FishMap / INDIA" everywhere (user decision 16 Dec 2026, replacing the
 * earlier EXPLORE lockup). No white background box behind the logo.
 */

const DARK_TEAL = "#0C3B4D";
const FONT =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

/** Horizontal lockup for headers: mark image + FishMap / INDIA text. */
function HorizontalLockup({ height }: { height: number }) {
  const fishSize = height === 30 ? 16 : 20;
  const indiaSize = height === 30 ? 7 : 8;
  return (
    <span
      className="inline-flex items-center select-none"
      style={{ height, gap: height === 30 ? 6 : 8 }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo-mark.png"
        alt=""
        aria-hidden="true"
        height={height}
        width={height}
        draggable={false}
        style={{ display: "block", height, width: "auto" }}
      />
      <span
        className="inline-flex flex-col justify-center leading-none"
        style={{ fontFamily: FONT }}
      >
        <span
          style={{
            fontSize: fishSize,
            fontWeight: 800,
            color: DARK_TEAL,
            lineHeight: 1.05,
          }}
        >
          FishMap
        </span>
        <span
          style={{
            fontSize: indiaSize,
            fontWeight: 600,
            letterSpacing: "0.62em",
            color: DARK_TEAL,
            lineHeight: 1.4,
          }}
        >
          INDIA
        </span>
      </span>
    </span>
  );
}

/** Stacked lockup for login / register / hero: full lockup image. */
function StackedLockup({ width }: { width: number }) {
  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src="/logo-lockup.png"
      alt="FishMap India"
      width={width}
      height="auto"
      draggable={false}
      className="select-none"
      style={{ display: "block", width, height: "auto" }}
    />
  );
}

export interface FishMapLogoProps {
  /**
   * Predefined responsive sizes:
   * - sm/md: horizontal lockup for headers (height ~30px / ~38px)
   * - lg/xl: stacked lockup for login/register/hero (width ~128px / ~168px)
   */
  size?: "sm" | "md" | "lg" | "xl";
  /**
   * Retained for API compatibility. The logo no longer renders any
   * background container — it always sits directly on the page.
   */
  withContainer?: boolean;
  /**
   * Optional official tagline
   */
  showTagline?: boolean;
  /**
   * Retained for API compatibility (previously next/image priority).
   */
  priority?: boolean;
  /**
   * Custom CSS classes for the outer wrapper
   */
  className?: string;
}

export default function FishMapLogo({
  size = "md",
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  withContainer = false,
  showTagline = false,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  priority = true,
  className = "",
}: FishMapLogoProps) {
  const logo =
    size === "sm" ? (
      <HorizontalLockup height={30} />
    ) : size === "md" ? (
      <HorizontalLockup height={38} />
    ) : size === "lg" ? (
      <StackedLockup width={128} />
    ) : (
      <StackedLockup width={168} />
    );

  if (!showTagline) {
    return (
      <div className={`inline-flex items-center ${className}`}>{logo}</div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      {logo}
      <span className="text-[10px] text-slate-500 hidden sm:block tracking-wide">
        Crowdsourced Indian Fishing Cartography
      </span>
    </div>
  );
}
