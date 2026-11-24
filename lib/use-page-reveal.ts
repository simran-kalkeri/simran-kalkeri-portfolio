"use client";

import { useEffect } from "react";

/** Progressive enhancement: source content stays visible if motion is unavailable. */
export function usePageReveal() {
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (preference.matches || !window.IntersectionObserver || !HTMLElement.prototype.animate) return;

    const tracked = new WeakSet<HTMLElement>();
    const active = new Map<HTMLElement, Animation>();
    let disabled = false;

    const release = (element: HTMLElement) => {
      const animation = active.get(element);
      if (!animation) return;
      active.delete(element);
      observer.unobserve(element);
      animation.cancel();
      element.dataset.revealState = "visible";
    };

    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const element = entry.target as HTMLElement;
        observer.unobserve(element);
        element.dataset.revealState = "revealing";
        active.get(element)?.play();
      }
    }, { threshold: 0.06, rootMargin: "0px 0px -24px 0px" });

    const prepare = (element: HTMLElement) => {
      if (disabled || tracked.has(element)) return;
      tracked.add(element);
      const bounds = element.getBoundingClientRect();
      // Restored scroll positions must not hide content already passed.
      if (bounds.height > 0 && bounds.bottom <= 0) return;
      const fadeOnly = element.dataset.reveal === "fade";
      const duration = Math.min(800, Math.max(220, Number(element.dataset.revealDuration) || 650));
      const delay = Math.min(240, Math.max(0, Number(element.dataset.revealDelay) || 0));
      const frames: Keyframe[] = fadeOnly
        ? [{ opacity: 0.08 }, { opacity: 1 }]
        : [{ opacity: 0.08, transform: "translateY(14px)", filter: "blur(2px)" },
          { opacity: 1, transform: "translateY(0)", filter: "blur(0)" }];
      try {
        const animation = element.animate(frames, {
          duration, delay, easing: "cubic-bezier(.16,1,.3,1)", fill: "both",
        });
        animation.pause();
        animation.currentTime = 0;
        active.set(element, animation);
        animation.finished.then(() => {
          if (active.get(element) === animation) release(element);
        }).catch(() => { /* Cancellation restores ordinary CSS. */ });
        if (bounds.height > 0 && bounds.top < window.innerHeight - 24 && bounds.bottom > 0) {
          element.dataset.revealState = "revealing";
          animation.play();
        } else {
          element.dataset.revealState = "waiting";
          observer.observe(element);
        }
      } catch {
        release(element);
        element.dataset.revealState = "visible";
      }
    };

    const scan = (root: Document | HTMLElement) => {
      if (root instanceof HTMLElement && root.matches("[data-reveal]")) prepare(root);
      root.querySelectorAll<HTMLElement>("[data-reveal]").forEach(prepare);
    };
    scan(document);

    // Filter results, details and chat replies receive the same entry treatment.
    const mutations = new MutationObserver(records => {
      for (const record of records) {
        for (const node of record.addedNodes) if (node instanceof HTMLElement) scan(node);
      }
      for (const element of active.keys()) if (!element.isConnected) release(element);
    });
    mutations.observe(document.body, { childList: true, subtree: true });

    const revealFocused = (event: FocusEvent) => {
      let element = event.target instanceof HTMLElement ? event.target : null;
      while (element) {
        if (active.get(element)?.playState === "paused") release(element);
        element = element.parentElement;
      }
    };
    const reduceMotion = (event: MediaQueryListEvent) => {
      if (!event.matches) return;
      disabled = true;
      observer.disconnect();
      for (const element of active.keys()) release(element);
    };
    document.addEventListener("focusin", revealFocused);
    preference.addEventListener("change", reduceMotion);
    return () => {
      mutations.disconnect();
      observer.disconnect();
      document.removeEventListener("focusin", revealFocused);
      preference.removeEventListener("change", reduceMotion);
      for (const element of active.keys()) release(element);
    };
  }, []);
}
