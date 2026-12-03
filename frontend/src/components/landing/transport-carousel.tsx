"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PointerEvent, ReactNode } from "react";
import { cn } from "@/lib/cn";

const SLIDES = [
  "/images/transportes/avion.jpg",
  "/images/transportes/barco.jpg",
  "/images/transportes/trailer.jpg",
];

const AUTOPLAY_MS = 5500;

export function TransportCarousel({ overlay }: { overlay?: ReactNode }) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [previous, setPrevious] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    SLIDES.forEach((src) => {
      const image = new Image();
      image.src = src;
    });
  }, []);

  const goTo = useCallback((next: number, step: 1 | -1) => {
    setPrevious(index);
    setDirection(step);
    setIndex((next + SLIDES.length) % SLIDES.length);
  }, [index]);

  const move = useCallback((step: 1 | -1) => goTo(index + step, step), [goTo, index]);

  useEffect(() => {
    if (reducedMotion) return;
    const timer = window.setTimeout(() => move(1), AUTOPLAY_MS);
    return () => window.clearTimeout(timer);
  }, [index, reducedMotion, move]);

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (reducedMotion) return;
    const frame = frameRef.current;
    if (!frame) return;
    const rect = frame.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    frame.style.setProperty("--px", x.toFixed(3));
    frame.style.setProperty("--py", y.toFixed(3));
  };

  const resetParallax = () => {
    const frame = frameRef.current;
    if (!frame) return;
    frame.style.setProperty("--px", "0");
    frame.style.setProperty("--py", "0");
  };

  return (
    <div
      ref={frameRef}
      role="region"
      aria-roledescription="carrusel"
      aria-label="Medios de transporte del comercio exterior"
      onMouseLeave={resetParallax}
      onPointerMove={handlePointerMove}
      onPointerLeave={resetParallax}
      className="relative w-full overflow-hidden bg-ink-950"
    >
      <div className="relative h-[64vh] max-h-[720px] min-h-[460px] w-full">
        <img
          src={SLIDES[previous]}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="carousel-media absolute inset-0 h-full w-full select-none object-cover"
        />

        <div
          key={index}
          className={cn(
            "absolute inset-0",
            !reducedMotion && (direction === 1 ? "animate-wipe-right" : "animate-wipe-left"),
          )}
        >
          <img
            src={SLIDES[index]}
            alt=""
            draggable={false}
            className="carousel-media absolute inset-0 h-full w-full select-none object-cover"
          />
        </div>

        {/* oscurecido para legibilidad del texto */}
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(10,28,34,0.93)_0%,rgba(10,28,34,0.78)_30%,rgba(10,28,34,0.4)_62%,rgba(10,28,34,0.12)_100%)]" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-ink-950/75 to-transparent" />

        <div className="absolute inset-0">
          <div className="container-page flex h-full items-center">
            <div className="max-w-[620px] py-10">{overlay}</div>
          </div>
        </div>

        <div
          className="absolute bottom-6 right-6 hidden items-center gap-1.5 sm:flex"
          aria-hidden="true"
        >
          {SLIDES.map((_, slideIndex) => (
            <span
              key={slideIndex}
              className={cn(
                "h-1 rounded-full transition-all duration-500",
                slideIndex === index ? "w-8 bg-white/85" : "w-3 bg-white/35",
              )}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
