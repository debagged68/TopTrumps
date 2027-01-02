"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Lock, Pause, Play } from "lucide-react";
import { PACKS } from "../../lib/packs";
import team from "../../data/team.json";

// The generated team follows the editorial card order. Group by the public
// pack catalogue instead of ranking by popularity or using a fixed example list.
const cast = PACKS.filter(pack => pack.available && pack.owned).flatMap(pack =>
  team.filter(person => person.playableCount > 0 && person.packs.includes(pack.name))
    .map(person => ({ ...person, deck: pack.name, packId: pack.id }))
);

export default function PaymentCastCarousel() {
  const rail = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(true);
  const [hovered, setHovered] = useState(false);

  const move = useCallback((direction: number) => {
    const node = rail.current;
    if (!node || !node.firstElementChild || node.scrollWidth <= node.clientWidth + 2) return;
    const max = node.scrollWidth - node.clientWidth;
    const first = node.children[0] as HTMLElement;
    const second = node.children[1] as HTMLElement | undefined;
    const step = second ? second.offsetLeft - first.offsetLeft : first.offsetWidth;
    const next = direction > 0 && node.scrollLeft >= max - 3 ? 0
      : direction < 0 && node.scrollLeft <= 3 ? max
      : Math.max(0, Math.min(max, node.scrollLeft + direction * step));
    node.scrollTo({
      left: next,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }, []);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const respectMotion = () => { if (motion.matches) setPlaying(false); };
    respectMotion();
    motion.addEventListener("change", respectMotion);
    return () => motion.removeEventListener("change", respectMotion);
  }, []);

  useEffect(() => {
    if (!playing || hovered) return;
    const timer = window.setInterval(() => {
      const bounds = rail.current?.getBoundingClientRect();
      if (bounds && bounds.bottom > 0 && bounds.top < window.innerHeight && !document.hidden) move(1);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [playing, hovered, move]);

  return <section className="coffee-cast-carousel" aria-label="All game characters, in deck order">
    <div className="coffee-cast-rail" ref={rail} tabIndex={0} aria-label="Swipe or use the arrows to browse characters"
      onPointerEnter={event => { if (event.pointerType === "mouse") setHovered(true); }}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setPlaying(false)}
      onTouchStart={() => setPlaying(false)}
      onKeyDown={event => {
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          setPlaying(false);
          move(event.key === "ArrowRight" ? 1 : -1);
        }
      }}>
      {cast.map(person => <article className="coffee-cast-card" key={person.packId + ":" + person.name}>
        <img src={person.portrait} alt="" loading="lazy" decoding="async" draggable={false} />
        {person.packId !== "donald" && <Lock size={15} aria-label="Locked" />}
        <div className="coffee-cast-caption">
          <strong>{person.name}</strong>
          <small>{person.deck}</small>
        </div>
      </article>)}
    </div>
    <div className="coffee-cast-controls">
      <button type="button" className="secondary" onClick={() => { setPlaying(false); move(-1); }} aria-label="Previous character"><ChevronLeft size={19} /></button>
      <button type="button" className="secondary" onClick={() => setPlaying(value => !value)} aria-label={playing ? "Pause character carousel" : "Play character carousel"}>
        {playing ? <Pause size={16} /> : <Play size={16} />}
      </button>
      <button type="button" className="secondary" onClick={() => { setPlaying(false); move(1); }} aria-label="Next character"><ChevronRight size={19} /></button>
    </div>
  </section>;
}
