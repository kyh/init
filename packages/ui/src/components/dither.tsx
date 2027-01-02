"use client";

import { useEffect, useRef } from "react";
import { cn } from "cn";

import { ditherFrame } from "./dither-field.ts";

const CELL_PX = 3;

const FRAME_MS = 1000 / 15;

const draw = (canvas: HTMLCanvasElement, seconds: number) => {
  const context = canvas.getContext("2d");
  const { height, width } = canvas;

  if (context === null || width === 0 || height === 0) {
    return;
  }

  const image = context.createImageData(width, height);

  for (const [cell, isLit] of ditherFrame({ height, seconds, width }).entries()) {
    image.data[cell * 4 + 3] = isLit * 255;
  }

  context.putImageData(image, 0, 0);
  context.globalCompositeOperation = "source-in";
  context.fillStyle = getComputedStyle(canvas).color;
  context.fillRect(0, 0, width, height);
  context.globalCompositeOperation = "source-over";
};

const play = (canvas: HTMLCanvasElement) => {
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  let request = 0;
  let isSeen = false;
  let drawnAt = Number.NEGATIVE_INFINITY;

  const tick = (now: number) => {
    if (now - drawnAt >= FRAME_MS) {
      drawnAt = now;
      draw(canvas, now / 1000);
    }

    request = isSeen && !still.matches ? requestAnimationFrame(tick) : 0;
  };

  const restart = () => {
    cancelAnimationFrame(request);
    drawnAt = Number.NEGATIVE_INFINITY;
    request = requestAnimationFrame(tick);
  };

  const resized = new ResizeObserver(() => {
    canvas.width = Math.ceil(canvas.clientWidth / CELL_PX);
    canvas.height = Math.ceil(canvas.clientHeight / CELL_PX);
    restart();
  });

  const seen = new IntersectionObserver(([entry]) => {
    isSeen = entry?.isIntersecting ?? false;
    restart();
  });

  resized.observe(canvas);
  seen.observe(canvas);
  still.addEventListener("change", restart);

  return () => {
    cancelAnimationFrame(request);
    resized.disconnect();
    seen.disconnect();
    still.removeEventListener("change", restart);
  };
};

/**
 * A meteor shower in 1-bit dither, for the background of a section. It fills its positioned
 * parent, in the color of its text, and keeps the left dark for what is written there. On a narrow
 * screen, where text runs all the way across, it is faint. It rests out of view, and shows one still frame to people who asked for less motion.
 */
export const Dither = ({ className }: { className?: string }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => (canvasRef.current === null ? undefined : play(canvasRef.current)), []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-0 size-full opacity-20 [image-rendering:pixelated] lg:opacity-40 xl:opacity-60",
        className,
      )}
    />
  );
};
