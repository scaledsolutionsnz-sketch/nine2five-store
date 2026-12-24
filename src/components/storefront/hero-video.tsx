"use client";

import { useEffect, useRef } from "react";

/** Match footage on the home page. It only downloads and plays once it is close to the screen. */
export function StoryVideo() {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const v = ref.current;
    if (!v || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // React's `muted` prop only sets the attribute, and iOS Safari then refuses to autoplay.
    v.muted = true;
    v.defaultMuted = true;
    const near = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) v.play().catch(() => {});
      else v.pause();
    }, { rootMargin: "200px" });
    near.observe(v);
    return () => near.disconnect();
  }, []);

  return (
    <video ref={ref} className="story-video" muted loop playsInline preload="none" poster="/hero-desktop-poster.jpg" aria-hidden="true">
      <source src="/hero-desktop.mp4" type="video/mp4" />
    </video>
  );
}
