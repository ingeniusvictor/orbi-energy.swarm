import React, { useEffect, useRef, useState } from "react";

const JUMP_MS = 820;
const TRAILS = 170;

interface Trail { angle: number; start: number; speed: number; width: number; tone: string }
const TONES = ["#ffffff", "#cfe2ff", "#9fd8ff", "#ffe2a0"];

/**
 * ES-20E: between two places there is a jump. The stars stretch, the light
 * arrives, and the battlefield is already there. It only covers: nothing waits
 * for it, and it takes itself away.
 */
export const HyperJump: React.FC<{ quiet: boolean }> = ({ quiet }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [over, setOver] = useState(quiet || (typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches));

  useEffect(() => {
    const canvas = canvasRef.current, ctx = canvas?.getContext("2d");
    if (over || !canvas || !ctx) return;
    // Half resolution is enough for light in motion.
    const width = canvas.width = Math.max(1, Math.round(window.innerWidth / 2));
    const height = canvas.height = Math.max(1, Math.round(window.innerHeight / 2));
    const far = Math.hypot(width, height) / 2;
    const trails: Trail[] = Array.from({ length: TRAILS }, (_, index) => ({
      angle: index * 2.399963 + Math.random() * 0.2, start: 0.03 + Math.random() * 0.5,
      speed: 0.7 + Math.random() * 0.9, width: 0.6 + Math.random() * 1.7, tone: TONES[index % TONES.length],
    }));
    let frame = 0, began = 0;
    const draw = (now: number) => {
      began ||= now;
      const t = Math.max(0, Math.min(1, (now - began) / JUMP_MS));
      if (t >= 1) { setOver(true); return; }
      const push = t * t * 1.9, stretch = Math.sin(Math.PI * Math.min(1, t * 1.15)) * 0.55;
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = `rgba(3, 4, 20, ${Math.min(1, 1.55 - t * 1.75)})`;
      ctx.fillRect(0, 0, width, height);
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      const fade = Math.min(1, (1 - t) * 2.2);
      for (const trail of trails) {
        const head = (trail.start + push * trail.speed) * far;
        const tail = Math.max(trail.start * far * 0.4, head - stretch * trail.speed * far);
        if (tail > far * 1.1) continue;
        const x = Math.cos(trail.angle), y = Math.sin(trail.angle);
        ctx.globalAlpha = fade * 0.8;
        ctx.strokeStyle = trail.tone;
        ctx.lineWidth = trail.width * (0.6 + head / far);
        ctx.beginPath();
        ctx.moveTo(width / 2 + x * tail, height / 2 + y * tail);
        ctx.lineTo(width / 2 + x * head, height / 2 + y * head);
        ctx.stroke();
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [over]);

  return over ? null : <canvas ref={canvasRef} className="orbi-hyperjump" aria-hidden="true" />;
};
