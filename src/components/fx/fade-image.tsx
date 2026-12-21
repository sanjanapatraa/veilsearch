"use client";

import { useCallback, useState } from "react";
import { cn } from "@/lib/cn";

/**
 * Proxied third-party image that reveals itself when loaded: a shimmer placeholder,
 * then a fade and settle (opacity + scale only). If it fails, the frame keeps a soft
 * gradient instead of a broken-image icon.
 */
export function FadeImage({ src, className, imgClassName }: { src: string; className?: string; imgClassName?: string }) {
  const [state, setState] = useState<"loading" | "loaded" | "error">("loading");

  // Images cached by the browser can finish before React attaches onLoad.
  const ref = useCallback((img: HTMLImageElement | null) => {
    if (img?.complete) setState(img.naturalWidth > 0 ? "loaded" : "error");
  }, []);

  return (
    <div className={cn("relative overflow-hidden bg-card", className)}>
      {state !== "loaded" && (
        <div
          aria-hidden
          className="absolute inset-0 overflow-hidden"
          style={{ background: "linear-gradient(135deg, color-mix(in oklab, var(--accent-1) 14%, transparent), color-mix(in oklab, var(--accent-2) 10%, transparent))" }}
        >
          {state === "loading" && <div className="animate-shimmer absolute inset-0 bg-gradient-to-r from-transparent via-fg/[0.06] to-transparent" />}
        </div>
      )}
      {state !== "error" && (
        // eslint-disable-next-line @next/next/no-img-element -- proxied third-party image, dimensions unknown
        <img
          ref={ref}
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setState("loaded")}
          onError={() => setState("error")}
          className={cn(
            "h-full w-full object-cover transition-[opacity,transform] duration-700 ease-[var(--ease-out-expo)]",
            state === "loaded" ? "scale-100 opacity-100" : "scale-[1.04] opacity-0",
            imgClassName,
          )}
        />
      )}
    </div>
  );
}
