"use client";

import { useEffect, useRef } from "react";

const DENSITY = 1 / 11000; // estrelas por pixel de área
const MAX_STARS = 140;

type Star = { x: number; y: number; r: number; phase: number; speed: number };

export function Starfield({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

    let stars: Star[] = [];
    let width = 0;
    let height = 0;
    let color = "#a3a3a3";
    let frame = 0;
    let onScreen = true;

    // A cor sai do CSS, então o campo acompanha a troca de tema sem recriar
    // nada: escuro vira pontinho claro, claro vira grão escuro no bege.
    const readColor = () => {
      color = getComputedStyle(canvas).color;
    };

    const draw = (time: number) => {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = color;

      for (const star of stars) {
        const twinkle = reduced.matches
          ? 0.55
          : 0.3 + 0.5 * (0.5 + 0.5 * Math.sin(time * 0.0012 * star.speed + star.phase));

        // deriva lenta: a estrela sobe e reaparece embaixo
        const y = reduced.matches
          ? star.y
          : (star.y - time * 0.004 * star.speed + height * 2) % height;

        ctx.globalAlpha = twinkle;
        ctx.beginPath();
        ctx.arc(star.x, y, star.r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
    };

    const layout = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const total = Math.min(MAX_STARS, Math.round(width * height * DENSITY));
      stars = Array.from({ length: total }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 0.9 + 0.35,
        phase: Math.random() * Math.PI * 2,
        speed: Math.random() * 0.7 + 0.3,
      }));

      readColor();
      draw(0);
    };

    const tick = (time: number) => {
      draw(time);
      frame = requestAnimationFrame(tick);
    };

    // Só anima o que a pessoa está vendo: fora da tela, aba em segundo plano
    // ou movimento reduzido, o laço nem roda.
    const sync = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      if (onScreen && !document.hidden && !reduced.matches) {
        frame = requestAnimationFrame(tick);
      }
    };

    layout();

    const resizeObserver = new ResizeObserver(layout);
    resizeObserver.observe(canvas);

    const intersectionObserver = new IntersectionObserver(([entry]) => {
      onScreen = entry?.isIntersecting ?? true;
      sync();
    });
    intersectionObserver.observe(canvas);

    const themeObserver = new MutationObserver(() => {
      readColor();
      if (!frame) draw(0);
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", sync);
    sync();

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      themeObserver.disconnect();
      document.removeEventListener("visibilitychange", sync);
      reduced.removeEventListener("change", sync);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className={`pointer-events-none size-full text-muted ${className}`}
    />
  );
}
