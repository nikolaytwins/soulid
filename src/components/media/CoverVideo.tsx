"use client";

import { useEffect, useRef, useState, type CSSProperties, type MouseEventHandler } from "react";

/** Portrait frame with cover crop inline; fullscreen shows the whole clip without crop. */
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
  const videoRef = useRef<HTMLVideoElement>(null);
  const [full, setFull] = useState(false);

  // Browsers often keep the previous clip when only the src attribute changes.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.pause();
    video.load();
  }, [src]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const sync = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      const active = doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
      setFull(active === video || active === video.parentElement);
    };

    const onWebkitBegin = () => setFull(true);
    const onWebkitEnd = () => setFull(false);

    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("webkitfullscreenchange", sync);
    video.addEventListener("webkitbeginfullscreen", onWebkitBegin);
    video.addEventListener("webkitendfullscreen", onWebkitEnd);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("webkitfullscreenchange", sync);
      video.removeEventListener("webkitbeginfullscreen", onWebkitBegin);
      video.removeEventListener("webkitendfullscreen", onWebkitEnd);
    };
  }, [src]);

  // Height + aspect-ratio; self-center so flex parents do not stretch it back to landscape.
  const frame: CSSProperties = {
    height: maxHeight,
    width: "auto",
    aspectRatio: "9 / 16",
    maxWidth: "100%",
    alignSelf: "center",
    flexShrink: 0
  };

  return (
    <div className={`relative mx-auto overflow-hidden bg-[#1A1A1A] ${className}`} style={frame}>
      <video
        key={src}
        ref={videoRef}
        src={src}
        controls
        playsInline
        preload="metadata"
        className={`absolute inset-0 h-full w-full ${full ? "object-contain bg-black" : "object-cover"}`}
        style={{ objectPosition: "center center" }}
        onClick={onClick}
      />
    </div>
  );
}
