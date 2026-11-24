"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export function useAdaptiveHeader() {
  const headerRef = useRef<HTMLElement>(null);
  const hiddenRef = useRef(false);
  const [hidden, setHidden] = useState(false);
  const [tone, setTone] = useState<"red" | "cream">("red");
  const [atTop, setAtTop] = useState(true);
  const [switching, setSwitching] = useState(false);
  const onFocus = useCallback(() => {
    hiddenRef.current = false;
    setHidden(false);
    setSwitching(false);
  }, []);

  useEffect(() => {
    const redSections = Array.from(document.querySelectorAll<HTMLElement>('[data-header-tone="red"]'));
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let previousY = Math.max(0, window.scrollY);
    let direction = 0;
    let directionStart = previousY;
    let actualTone: "red" | "cream" = "red";
    let pendingTone: "red" | "cream" | null = null;
    let timer = 0;
    let frame = 0;
    const changeTone = (next: "red" | "cream") => {
      if (next === actualTone) {
        if (pendingTone) { window.clearTimeout(timer); pendingTone = null; setSwitching(false); }
        return;
      }
      if (next === pendingTone) return;
      window.clearTimeout(timer);
      if (hiddenRef.current || preference.matches || headerRef.current?.contains(document.activeElement)) {
        actualTone = next; pendingTone = null; setTone(next); setSwitching(false);
      } else {
        pendingTone = next;
        setSwitching(true);
        timer = window.setTimeout(() => {
          actualTone = next; pendingTone = null; setTone(next); setSwitching(false);
        }, 260);
      }
    };
    const update = () => {
      frame = 0;
      const currentY = Math.max(0, window.scrollY);
      const delta = currentY - previousY;
      if (currentY <= 120) { hiddenRef.current = false; direction = 0; directionStart = currentY; }
      else if (delta !== 0) {
        const nextDirection = delta > 0 ? 1 : -1;
        if (nextDirection !== direction) { direction = nextDirection; directionStart = previousY; }
        if (Math.abs(currentY - directionStart) >= 12) {
          hiddenRef.current = direction > 0; directionStart = currentY;
        }
      }
      setHidden(hiddenRef.current);
      setAtTop(currentY < 8);
      const sampleY = (headerRef.current?.offsetHeight || 76) * 0.55;
      changeTone(redSections.some(section => {
        const bounds = section.getBoundingClientRect();
        return bounds.top <= sampleY && bounds.bottom > sampleY;
      }) ? "red" : "cream");
      previousY = currentY;
    };
    const onScroll = () => { if (!frame) frame = window.requestAnimationFrame(update); };
    const reduceMotion = (event: MediaQueryListEvent) => {
      if (event.matches && pendingTone) {
        window.clearTimeout(timer); actualTone = pendingTone; pendingTone = null;
        setTone(actualTone); setSwitching(false);
      }
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    preference.addEventListener("change", reduceMotion);
    return () => {
      window.cancelAnimationFrame(frame); window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      preference.removeEventListener("change", reduceMotion);
    };
  }, []);
  return { headerRef, hidden, tone, atTop, switching, onFocus };
}
