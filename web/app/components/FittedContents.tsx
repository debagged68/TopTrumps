"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { fitFullWidth } from "../../lib/card-fit.mjs";

/** Keep a full-width card face while fitting complete, reflowed content
 * vertically. A long quote may use smaller text but never a narrower bubble. */
export default function FittedContents({ children, className = "" }: { children: ReactNode; className?: string }) {
  const frame = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = frame.current;
    const inner = content.current;
    if (!box || !inner) return;

    let scheduled = 0;
    let previous: { width: number; height: number; naturalHeight: number; naturalWidth: number } | null = null;
    const naturalHeight = () => Math.max(inner.offsetHeight, inner.scrollHeight);
    const fit = () => {
      const width = box.clientWidth;
      const height = box.clientHeight - 1;
      if (width <= 0 || height <= 0) return;
      // Our own width compensation can fire ResizeObserver too. Do not
      // repeatedly fit unchanged content or oscillate between line breaks.
      if (previous && previous.width === width && previous.height === height &&
          previous.naturalHeight === naturalHeight() && previous.naturalWidth === inner.offsetWidth) return;
      const result = fitFullWidth(width, height, layoutWidth => {
        inner.style.width = `${layoutWidth}px`;
        return naturalHeight();
      });
      inner.style.width = `${result.layoutWidth}px`;
      inner.style.transform = `scale(${result.scale})`;
      previous = { width, height, naturalHeight: naturalHeight(), naturalWidth: inner.offsetWidth };
    };
    const schedule = () => {
      if (scheduled) return;
      scheduled = window.requestAnimationFrame(() => {
        scheduled = 0;
        fit();
      });
    };
    fit();
    const observer = new ResizeObserver(schedule);
    observer.observe(box);
    observer.observe(inner);
    return () => {
      observer.disconnect();
      if (scheduled) window.cancelAnimationFrame(scheduled);
    };
  }, []);
  return <div className={"fitted-contents-frame " + className} ref={frame}>
    <div className="fitted-contents-inner" ref={content}>{children}</div>
  </div>;
}
