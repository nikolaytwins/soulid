"use client";

import { useEffect, useState } from "react";

export function HoverVideoField({
  currentUrl,
  labels,
  videoClassName
}: {
  currentUrl: string;
  labels: { video: string; choose: string; replace: string; remove: string; hint: string };
  videoClassName?: string;
}) {
  const [remove, setRemove] = useState(false);
  const [localUrl, setLocalUrl] = useState<string | null>(null);

  useEffect(() => {
    setRemove(false);
    setLocalUrl(null);
  }, [currentUrl]);

  useEffect(() => {
    return () => {
      if (localUrl) URL.revokeObjectURL(localUrl);
    };
  }, [localUrl]);

  const shown = remove ? "" : localUrl || currentUrl;

  return (
    <div className="flex flex-col gap-2" onClick={(e) => e.stopPropagation()}>
      <span className="text-xs font-semibold tracking-wide text-[#6E6878]">{labels.video}</span>
      {shown && videoClassName !== "hidden" ? (
        <video src={shown} controls playsInline preload="metadata" className={videoClassName ?? "w-full max-h-48 bg-black"} />
      ) : null}
      <input
        type="file"
        name="video"
        accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (localUrl) URL.revokeObjectURL(localUrl);
          setRemove(false);
          setLocalUrl(file ? URL.createObjectURL(file) : null);
        }}
        className="text-xs text-[#6E6878]"
      />
      {currentUrl && !localUrl ? (
        <label className="flex items-center gap-2 text-xs text-[#6E6878]">
          <input
            type="checkbox"
            name="removeVideo"
            value="1"
            checked={remove}
            onChange={(e) => setRemove(e.target.checked)}
          />
          {labels.remove}
        </label>
      ) : null}
      <span className="text-[11px] text-[#6E6878]">{labels.hint}</span>
    </div>
  );
}
