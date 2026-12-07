"use client";

import { useEffect } from "react";

/** Keeps a focused control visible when the visual viewport shrinks for the on-screen keyboard. */
export function MobileKeyboardAware() {
  useEffect(() => {
    const visualViewport = window.visualViewport;
    if (!visualViewport) return;

    let scheduled = false;
    const revealFocusedControl = () => {
      if (scheduled) return;
      scheduled = true;
      window.requestAnimationFrame(() => {
        scheduled = false;
        const active = document.activeElement;
        if (!(active instanceof HTMLElement)) return;
        if (!active.matches("input, textarea, select, [contenteditable='true']")) return;
        const rect = active.getBoundingClientRect();
        const viewportBottom = visualViewport.offsetTop + visualViewport.height;
        const viewportTop = visualViewport.offsetTop;
        if (rect.bottom > viewportBottom - 12 || rect.top < viewportTop + 8) {
          active.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "auto" });
        }
      });
    };

    visualViewport.addEventListener("resize", revealFocusedControl);
    visualViewport.addEventListener("scroll", revealFocusedControl);
    return () => {
      visualViewport.removeEventListener("resize", revealFocusedControl);
      visualViewport.removeEventListener("scroll", revealFocusedControl);
    };
  }, []);

  return null;
}
