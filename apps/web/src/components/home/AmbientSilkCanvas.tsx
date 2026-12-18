"use client";

import React, { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export function AmbientSilkCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const scrollState = { progress: 0 };
    const st = ScrollTrigger.create({
      start: 0,
      end: "max",
      scrub: 0.6,
      onUpdate: (self) => {
        scrollState.progress = self.progress;
      },
    });

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let time = 0;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const drawFrame = () => {
      ctx.clearRect(0, 0, width, height);

      const isMobile = width < 768;
      const strandCount = isMobile ? 3 : 5;
      const scrollPhase = scrollState.progress * Math.PI * 1.4;
      const verticalDrift = (scrollState.progress - 0.5) * 90;

      const palette = [
        "rgba(197, 160, 89, 0.22)",
        "rgba(211, 178, 110, 0.16)",
        "rgba(139, 109, 56, 0.13)",
        "rgba(197, 160, 89, 0.11)",
        "rgba(74, 20, 28, 0.05)",
      ];

      for (let i = 0; i < strandCount; i++) {
        const yBase =
          height * (0.2 + i * 0.16) +
          verticalDrift * (0.4 + i * 0.15) +
          Math.sin(time * 0.45 + i + scrollPhase) * 26;

        ctx.beginPath();
        const steps = isMobile ? 8 : 14;
        for (let s = 0; s <= steps; s++) {
          const x = (s / steps) * (width + 120) - 60;
          const wave =
            Math.sin((s / steps) * Math.PI * 2.2 + time * 0.55 + i * 0.9 + scrollPhase) *
              (isMobile ? 28 : 48) +
            Math.cos((s / steps) * Math.PI * 1.1 - time * 0.3 + i) * 18;
          const y = yBase + wave;
          if (s === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }

        const grad = ctx.createLinearGradient(0, yBase - 60, width, yBase + 60);
        grad.addColorStop(0, "rgba(197, 160, 89, 0.02)");
        grad.addColorStop(0.5, palette[i % palette.length]);
        grad.addColorStop(1, "rgba(197, 160, 89, 0.02)");

        ctx.strokeStyle = grad;
        ctx.lineWidth = isMobile ? 1.5 : 2 + (i % 2) * 0.8;
        ctx.stroke();
      }

      if (!prefersReduced) {
        time += 0.011;
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      st.kill();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 opacity-85"
    />
  );
}
