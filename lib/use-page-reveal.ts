"use client";

import { useEffect } from "react";

type Reveal = { once: boolean; phase: "waiting" | "revealing" | "visible"; animation?: Animation };

/** Visible source CSS is the fallback; page reveals rearm outside the viewport. */
export function usePageReveal() {
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (preference.matches || !window.IntersectionObserver || !HTMLElement.prototype.animate) return;
    const tracked = new WeakSet<HTMLElement>();
    const records = new Map<HTMLElement, Reveal>();
    let disabled = false;

    const expose = (element: HTMLElement, record: Reveal) => {
      record.animation?.cancel();
      record.animation = undefined;
      record.phase = "visible";
      element.dataset.revealState = "visible";
      if (record.once) { observer.unobserve(element); records.delete(element); }
    };
    const animate = (element: HTMLElement, record: Reveal, play: boolean, fromTop = false) => {
      record.animation?.cancel();
      const distance = fromTop ? -24 : 24;
      const fadeOnly = element.dataset.reveal === "fade";
      const duration = record.once
        ? Math.min(500, Math.max(320, Number(element.dataset.revealDuration) || 380))
        : 1400;
      const frames: Keyframe[] = fadeOnly
        ? [{ opacity: 0.02 }, { opacity: 1 }]
        : [{ opacity: 0.02, transform: `translateY(${distance}px)`, filter: "blur(3px)" },
          { opacity: 1, transform: "translateY(0)", filter: "blur(0)" }];
      try {
        const animation = element.animate(frames, {
          duration, delay: Math.min(180, Math.max(0, Number(element.dataset.revealDelay) || 0)),
          easing: record.once ? "ease-out" : "cubic-bezier(.4,0,.6,1)", fill: "both",
        });
        record.animation = animation;
        record.phase = play ? "revealing" : "waiting";
        element.dataset.revealState = record.phase;
        animation.finished.then(() => {
          if (record.animation === animation) expose(element, record);
        }).catch(() => { /* Cancellation restores ordinary CSS. */ });
        if (!play) { animation.pause(); animation.currentTime = 0; }
      } catch { expose(element, record); }
    };
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const element = entry.target as HTMLElement;
        const record = records.get(element);
        if (!record || disabled) continue;
        if (!entry.isIntersecting) {
          // Full exit rearms a page block without hiding it halfway through reading.
          if (!record.once && record.phase !== "waiting" && !element.contains(document.activeElement)) {
            animate(element, record, false, entry.boundingClientRect.bottom <= 0);
          }
        } else if (entry.intersectionRatio >= 0.08 && entry.boundingClientRect.height > 0 && record.phase === "waiting") {
          if (element.contains(document.activeElement)) expose(element, record);
          else animate(element, record, true, entry.boundingClientRect.top < 0);
        }
      }
    }, { threshold: [0, 0.08] });

    const prepare = (element: HTMLElement) => {
      if (disabled || tracked.has(element)) return;
      tracked.add(element);
      const bounds = element.getBoundingClientRect();
      const record: Reveal = { once: element.hasAttribute("data-reveal-duration"), phase: "visible" };
      records.set(element, record);
      // First hero entry runs in CSS; later visits use the observer.
      if (element.hasAttribute("data-intro") && bounds.height > 0 && bounds.bottom > 0 && bounds.top < innerHeight) {
        element.dataset.revealState = "visible";
      } else animate(element, record, false, bounds.bottom <= 0);
      observer.observe(element);
    };
    const scan = (root: Document | HTMLElement) => {
      if (root instanceof HTMLElement && root.matches("[data-reveal]")) prepare(root);
      root.querySelectorAll<HTMLElement>("[data-reveal]").forEach(prepare);
    };
    scan(document);
    const mutations = new MutationObserver(changes => {
      for (const change of changes) for (const node of change.addedNodes) if (node instanceof HTMLElement) scan(node);
      for (const [element, record] of records) if (!element.isConnected) {
        record.animation?.cancel(); observer.unobserve(element); records.delete(element);
      }
    });
    mutations.observe(document.body, { childList: true, subtree: true });
    const revealFocused = (event: FocusEvent) => {
      let element = event.target instanceof HTMLElement ? event.target : null;
      while (element) {
        const record = records.get(element);
        if (record && (!record.once || record.phase === "waiting")) expose(element, record);
        element = element.parentElement;
      }
    };
    const releaseAll = () => {
      observer.disconnect();
      for (const [element, record] of records) expose(element, record);
      records.clear();
    };
    const reduceMotion = (event: MediaQueryListEvent) => { if (event.matches) { disabled = true; releaseAll(); } };
    document.addEventListener("focusin", revealFocused);
    preference.addEventListener("change", reduceMotion);
    return () => {
      disabled = true; mutations.disconnect(); releaseAll();
      document.removeEventListener("focusin", revealFocused);
      preference.removeEventListener("change", reduceMotion);
    };
  }, []);
}
