"use client";

import type { CSSProperties, MouseEventHandler } from "react";

/** Portrait frame that crops the clip with object-fit: cover — no letterbox bars. */
export function CoverVideo({
  src,
  maxHeight = "min(52vh, 380px)",
  className = "",
  onClick
}: {
  src: string;
  maxHeight?: string;
  className?: string;
  onClick?: MouseEventHandler<HTMLVideoElement>;
}) {
  const frame: CSSProperties = {
    height: maxHeight,
    aspectRatio: "9 / 16",
    maxWidth: "100%"
  };
  return (
    <div className={`relative mx-auto overflow-hidden bg-[#1A1A1A] ${className}`} style={frame}>
      <video
        src={src}
        controls
        playsInline
        preload="metadata"
        className="absolute inset-0 h-full w-full object-cover"
        style={{ objectPosition: "center center" }}
        onClick={onClick}
      />
    </div>
  );
}
