import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Bell, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import type { Sneaker } from '../types';
import { SneakerImage } from './SneakerImage';

interface HeroReelProps {
  sneakers: Sneaker[];
  onShopDrop: (sneaker: Sneaker) => void;
  onSetAlert: (sneaker: Sneaker) => void;
}

const SLIDE_DURATION_MS = 7500;

interface Particle {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
}

export function HeroReel({ sneakers, onShopDrop, onSetAlert }: HeroReelProps) {
  const featured = sneakers.filter((s) => s.isHeroFeature);
  const slides = featured.length > 0 ? featured : sneakers.slice(0, 3);

  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [progress, setProgress] = useState(0);
  const [cycleKey, setCycleKey] = useState(0);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLElement | null>(null);
  const elapsedRef = useRef(0);
  const lastTickRef = useRef<number | null>(null);

  const activeSlide = slides[activeIndex] ?? slides[0];

  useEffect(() => {
    if (!isPlaying || slides.length <= 1) {
      lastTickRef.current = null;
      return;
    }

    let rafId = 0;
    const step = (timestamp: number) => {
      if (lastTickRef.current === null) {
        lastTickRef.current = timestamp;
      }
      const dt = timestamp - lastTickRef.current;
      lastTickRef.current = timestamp;
      elapsedRef.current += dt;

      if (elapsedRef.current >= SLIDE_DURATION_MS) {
        elapsedRef.current = 0;
        setProgress(0);
        setActiveIndex((prev) => (prev + 1) % slides.length);
        setCycleKey((k) => k + 1);
      } else {
        setProgress(elapsedRef.current / SLIDE_DURATION_MS);
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      lastTickRef.current = null;
    };
  }, [isPlaying, slides.length]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let width = 0;
    let height = 0;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const particles: Particle[] = Array.from({ length: 34 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.7 + Math.random() * 1.8,
      vx: 0.08 + Math.random() * 0.22,
      vy: -(0.12 + Math.random() * 0.28),
      alpha: 0.06 + Math.random() * 0.22,
    }));

    let rafId = 0;
    const render = () => {
      ctx.clearRect(0, 0, width, height);
      if (isPlaying) {
        for (const p of particles) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.y < -10) {
            p.y = height + 10;
            p.x = Math.random() * width;
          }
          if (p.x > width + 10) {
            p.x = -10;
          }
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(244, 244, 246, ${p.alpha})`;
          ctx.fill();
        }
      }
      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [isPlaying]);

  const goToSlide = (index: number) => {
    const next = (index + slides.length) % slides.length;
    elapsedRef.current = 0;
    setProgress(0);
    setActiveIndex(next);
    setCycleKey((k) => k + 1);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse' || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: nx * 16, y: ny * 10 });
  };

  const handlePointerLeave = () => {
    setTilt({ x: 0, y: 0 });
  };

  if (!activeSlide) {
    return (
      <section className="relative min-h-[600px] h-[calc(100vh-64px)] max-h-[820px] bg-[#0B0B0D] flex items-center justify-center">
        <div className="w-10 h-10 border-2 border-white/15 border-t-[#E11D2E] rounded-full animate-spin" />
      </section>
    );
  }

  const isPositive = activeSlide.change24h >= 0;

  return (
    <section
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      aria-label="Featured drop showcase"
      className="relative w-full min-h-[580px] h-[calc(100vh-64px)] max-h-[840px] overflow-hidden bg-[#0B0B0D] select-none"
    >
      <div
        className="absolute inset-0 transition-transform duration-500 ease-out will-change-transform"
        style={{
          transform: `translate3d(${tilt.x * -0.5}px, ${tilt.y * -0.4}px, 0) scale(1.03)`,
        }}
      >
        {slides.map((slide, idx) => {
          const isActive = idx === activeIndex;
          const slideAngle =
            slide.heroAngle === 'macro'
              ? 'animate-reel-macro'
              : slide.heroAngle === 'dolly'
                ? 'animate-reel-dolly'
                : 'animate-reel-wide';
          return (
            <div
              key={slide.id}
              className={`absolute inset-0 transition-opacity duration-700 ease-out ${
                isActive ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
              }`}
            >
              <SneakerImage
                key={isActive ? `${slide.id}-${cycleKey}` : slide.id}
                src={slide.image}
                alt={`${slide.name} showcase`}
                loading={idx === 0 ? 'eager' : 'lazy'}
                className={`w-full h-full object-cover object-center lg:object-[64%_50%] will-change-transform ${
                  isActive ? slideAngle : ''
                } ${!isPlaying ? 'animate-reel-paused' : ''}`}
              />
            </div>
          );
        })}
      </div>

      <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
        <div
          className={`absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/25 to-transparent blur-2xl ${
            isPlaying ? 'animate-light-sweep' : 'opacity-0'
          }`}
        />
      </div>

      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 w-full h-full"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-30 bg-gradient-to-r from-[#0B0B0D]/95 via-[#0B0B0D]/60 to-[#0B0B0D]/15"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-30 bg-gradient-to-t from-[#0B0B0D] via-transparent to-[#0B0B0D]/35"
      />

      <div className="relative z-40 mx-auto flex h-full max-w-[1280px] flex-col justify-between px-6 pt-14 pb-8 md:px-10 md:pt-20 md:pb-10">
        <div />

        <div className="max-w-xl">
          <div className="mb-4 flex flex-wrap items-center gap-2 text-xs font-medium text-[#A4A4AE]">
            <span>{activeSlide.brand}</span>
            <span aria-hidden="true">·</span>
            <span>{activeSlide.releaseYear} Release</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {activeSlide.totalStock > 0 ? `${activeSlide.totalStock} pairs verified` : 'Sold out'}
            </span>
          </div>

          <h1 className="font-display text-[clamp(2.75rem,5.2vw,4.75rem)] font-bold tracking-tight text-[#F4F4F6] leading-[0.98] [text-wrap:balance]">
            {activeSlide.name}
          </h1>

          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-[#C2C2CB]">
            {activeSlide.heroCaption ?? activeSlide.description}
          </p>

          <div className="mt-6 flex items-baseline gap-5">
            <div>
              <span className="block text-xs text-[#9A9AA3]">Lowest ask</span>
              <span className="font-mono text-2xl font-medium text-[#F4F4F6] tabular-nums">
                ${activeSlide.lowestAsk}
              </span>
            </div>
            <div className="h-8 w-px bg-white/10" aria-hidden="true" />
            <div>
              <span className="block text-xs text-[#9A9AA3]">24h change</span>
              <span
                className={`font-mono text-sm font-medium tabular-nums ${
                  isPositive ? 'text-[#22C55E]' : 'text-[#F87171]'
                }`}
              >
                {isPositive ? `+${activeSlide.change24h}% up` : `${activeSlide.change24h}% down`}
              </span>
            </div>
            <div className="hidden sm:block h-8 w-px bg-white/10" aria-hidden="true" />
            <div className="hidden sm:block">
              <span className="block text-xs text-[#9A9AA3]">Last sale</span>
              <span className="font-mono text-sm text-[#D4D4DC] tabular-nums">
                ${activeSlide.lastSale}
              </span>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => onShopDrop(activeSlide)}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-[#E11D2E] px-6 py-3 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#C81625] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D2E] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Shop This Drop
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onSetAlert(activeSlide)}
              className="inline-flex items-center justify-center gap-2 rounded-md border border-white/15 bg-white/[0.03] px-5 py-3 text-sm font-medium text-[#F4F4F6] transition-colors duration-150 hover:border-white/30 hover:bg-white/[0.07] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Bell className="h-4 w-4 text-[#C2C2CB]" aria-hidden="true" />
              Set Price Alert
            </button>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-4 border-t border-white/10 pt-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="grid flex-1 max-w-2xl grid-cols-3 gap-4">
            {slides.map((slide, idx) => {
              const isCurrent = idx === activeIndex;
              const isPast = idx < activeIndex;
              const fillScale = isPast ? 1 : isCurrent ? progress : 0;
              return (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => goToSlide(idx)}
                  aria-label={`View reel ${idx + 1}: ${slide.name}`}
                  aria-current={isCurrent ? 'true' : undefined}
                  className="group text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white cursor-pointer"
                >
                  <div className="relative h-[2px] w-full overflow-hidden bg-white/15">
                    <div
                      className="h-full w-full origin-left bg-[#E11D2E]"
                      style={{ transform: `scaleX(${fillScale})` }}
                    />
                  </div>
                  <div className="mt-2.5 flex items-baseline justify-between gap-2">
                    <span
                      className={`truncate text-xs font-medium transition-colors ${
                        isCurrent ? 'text-[#F4F4F6]' : 'text-[#8C8C96] group-hover:text-[#C8C8D0]'
                      }`}
                    >
                      0{idx + 1}. {slide.brand} {slide.name.replace(/^Air Jordan |^Nike /, '').split("'")[1] ?? slide.name}
                    </span>
                    <span className="hidden md:inline font-mono text-[11px] text-[#8C8C96] tabular-nums shrink-0">
                      ${slide.lowestAsk}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => goToSlide(activeIndex - 1)}
              aria-label="Previous featured drop"
              className="flex h-10 w-10 items-center justify-center rounded-md border border-white/12 bg-[#131316]/80 text-[#D4D4DC] transition-colors hover:border-white/25 hover:text-white focus-visible:outline-2 focus-visible:outline-white cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              aria-label={isPlaying ? 'Pause showcase reel' : 'Play showcase reel'}
              className="flex h-10 w-10 items-center justify-center rounded-md border border-white/12 bg-[#131316]/80 text-[#D4D4DC] transition-colors hover:border-white/25 hover:text-white focus-visible:outline-2 focus-visible:outline-white cursor-pointer"
            >
              {isPlaying ? (
                <Pause className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Play className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => goToSlide(activeIndex + 1)}
              aria-label="Next featured drop"
              className="flex h-10 w-10 items-center justify-center rounded-md border border-white/12 bg-[#131316]/80 text-[#D4D4DC] transition-colors hover:border-white/25 hover:text-white focus-visible:outline-2 focus-visible:outline-white cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
