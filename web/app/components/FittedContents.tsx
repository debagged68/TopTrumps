"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

/** Fit complete natural content, rather than clipping, clamping or scrolling it. */
export default function FittedContents({ children, className = "" }: { children: ReactNode; className?: string }) {
  const frame = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const box = frame.current;
    const inner = content.current;
    if (!box || !inner) return;
    const fit = () => {
      if (box.clientHeight > 1 && inner.offsetHeight > 0) {
        setScale(Math.min(1, (box.clientHeight - 1) / inner.offsetHeight));
      }
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    observer.observe(inner);
    return () => observer.disconnect();
  }, []);
  return <div className={"fitted-contents-frame " + className} ref={frame}>
    <div className="fitted-contents-inner" ref={content} style={{ transform: `scale(${scale})` }}>{children}</div>
  </div>;
}
