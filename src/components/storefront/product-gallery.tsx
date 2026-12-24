"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Image from "next/image";
import { sockLook } from "@/lib/sock-look";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function ProductGallery({
  images,
  name,
  isOnSale,
}: {
  images: string[];
  name: string;
  isOnSale: boolean;
}) {
  // Filter out null / empty / whitespace-only URLs upfront
  const sock = sockLook(name);
  const validImages = [...(sock ? [sock.cut] : []), ...images.filter((url) => url && url.trim() !== "")];

  const [hiddenIndexes, setHiddenIndexes] = useState<number[]>([]);
  const [current, setCurrent] = useState(0);
  const [autoPlay, setAutoPlay] = useState(!sock);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const visibleImages = validImages.filter((_, i) => !hiddenIndexes.includes(i));

  // If active slide was hidden, reset to 0
  useEffect(() => {
    if (current >= visibleImages.length && visibleImages.length > 0) {
      setCurrent(0);
    }
  }, [visibleImages.length, current]);

  const handleImageError = (originalIndex: number) => {
    setHiddenIndexes((prev) => (prev.includes(originalIndex) ? prev : [...prev, originalIndex]));
  };

  const stopAuto = useCallback(() => {
    setAutoPlay(false);
    if (intervalRef.current) clearInterval(intervalRef.current);
  }, []);

  useEffect(() => {
    if (!autoPlay || visibleImages.length <= 1) return;
    intervalRef.current = setInterval(() => {
      setCurrent((i) => (i + 1) % visibleImages.length);
    }, 3000);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [autoPlay, visibleImages.length]);

  function goTo(index: number) { stopAuto(); setCurrent(index); }
  function prev() { stopAuto(); setCurrent((i) => (i - 1 + visibleImages.length) % visibleImages.length); }
  function next() { stopAuto(); setCurrent((i) => (i + 1) % visibleImages.length); }

  if (visibleImages.length === 0) {
    return (
      <div style={{ borderRadius: 22, overflow: "hidden", border: "1px solid rgba(10,42,21,0.13)", background: "#fbfdf8", aspectRatio: "1/1.1", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <span style={{ color: "rgba(10,42,21,0.72)", fontSize: 15 }}>Image coming soon</span>
      </div>
    );
  }

  // Build a map from visible index → original index for error handling
  const visibleOriginalIndexes = validImages
    .map((_, i) => i)
    .filter((i) => !hiddenIndexes.includes(i));

  return (
    <div>
      {/* Main image */}
      <div style={{ borderRadius: 34, overflow: visibleImages[current] === sock?.cut ? "visible" : "hidden", position: "relative", aspectRatio: "1/1.04", boxShadow: visibleImages[current] === sock?.cut ? "none" : "-14px 28px 48px rgba(10,42,21,0.3)" }}>
        {visibleImages[current] === sock?.cut && sock ? (
          <Image quality={90}
            src={sock.cut}
            alt={name}
            width={sock.w}
            height={sock.h}
            priority
            sizes="(max-width: 900px) 70vw, 460px"
            style={{ position: "absolute", inset: 0, margin: "auto", width: sock.w > sock.h * 0.8 ? "88%" : "auto", height: sock.w > sock.h * 0.8 ? "auto" : "92%", maxHeight: "94%", objectFit: "contain", filter: "drop-shadow(-26px 38px 28px rgba(8,24,14,0.5))" }}
          />
        ) : visibleImages[current] && (
          <Image quality={90}
            key={visibleImages[current]}
            src={visibleImages[current]}
            alt={`${name} ${current + 1}`}
            fill
            className="object-cover object-center"
            priority={current === 0}
            sizes="(max-width: 900px) 100vw, 640px"
            onError={() => handleImageError(visibleOriginalIndexes[current])}
          />
        )}

        {isOnSale && (
          <span style={{ position: "absolute", top: 16, left: 16, background: "#1f6b2a", color: "#fff", borderRadius: 999, padding: "4px 12px", fontSize: 14, fontWeight: 700, zIndex: 2 }}>
            Sale
          </span>
        )}

        {visibleImages.length > 1 && (
          <>
            <button onClick={prev} aria-label="Previous image" style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", width: 46, height: 46, borderRadius: "50%", background: "#fff", border: "none", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", zIndex: 2, transition: "background 0.2s" }}>
              <ChevronLeft style={{ width: 20, height: 20, color: "#0a2a15" }} />
            </button>
            <button onClick={next} aria-label="Next image" style={{ position: "absolute", right: 14, top: "50%", transform: "translateY(-50%)", width: 46, height: 46, borderRadius: "50%", background: "#fff", border: "none", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", zIndex: 2, transition: "background 0.2s" }}>
              <ChevronRight style={{ width: 20, height: 20, color: "#0a2a15" }} />
            </button>

            {/* Dot indicators */}
            <div style={{ position: "absolute", bottom: 14, left: "50%", transform: "translateX(-50%)", display: "flex", gap: 6, zIndex: 2 }}>
              {visibleImages.map((_, i) => (
                <button key={i} onClick={() => goTo(i)} aria-label={`Go to image ${i + 1}`}
                  style={{ width: i === current ? 20 : 6, height: 6, borderRadius: 999, background: i === current ? "#1f6b2a" : "rgba(10,42,21,0.35)", border: "none", cursor: "pointer", padding: 0, transition: "all 0.3s ease" }} />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Thumbnail strip */}
      {visibleImages.length > 1 && (
        <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
          {visibleImages.slice(0, 7).map((url, i) => (
            <button key={i} onClick={() => goTo(i)}
              style={{ flex: "0 1 74px", minWidth: 0, aspectRatio: "1", borderRadius: 14, overflow: "hidden", border: i === current ? "2px solid #1f6b2a" : "1px solid rgba(10,42,21,0.13)", position: "relative", background: "#fbfdf8", padding: 0, cursor: "pointer", transition: "border-color 0.2s" }}>
              <Image quality={90} src={url} alt={`${name} ${i + 1}`} fill className={url === sock?.cut ? "object-contain p-1.5" : "object-cover object-center"} sizes="74px"
                onError={() => handleImageError(visibleOriginalIndexes[i])} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
