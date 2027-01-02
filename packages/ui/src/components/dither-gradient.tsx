"use client";

import { useEffect, useRef } from "react";

import { fitDots } from "./dither-canvas.ts";

const BAYER_SIZE = 8;

const BAYER = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28,
  52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7,
  39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21,
].map((rank) => (rank + 0.5) / (BAYER_SIZE * BAYER_SIZE));

const DARK_UNTIL = 0.35;

const paint = (canvas: HTMLCanvasElement) => {
  const context = canvas.getContext("2d");
  const { height, width } = canvas;

  if (context === null) {
    return;
  }

  context.fillStyle = getComputedStyle(canvas).color;

  for (let y = Math.floor(height * DARK_UNTIL); y < height; y += 1) {
    const light = (((y + 1) / height - DARK_UNTIL) / (1 - DARK_UNTIL)) ** 2 * 0.8;

    for (let x = 0; x < width; x += 1) {
      if (light > (BAYER[(y % BAYER_SIZE) * BAYER_SIZE + (x % BAYER_SIZE)] ?? 1)) {
        context.fillRect(x, y, 1, 1);
      }
    }
  }
};

const keepPainted = (canvas: HTMLCanvasElement, box: HTMLElement) => {
  const resized = new ResizeObserver(([entry]) => {
    if (entry !== undefined) {
      fitDots(canvas, entry.contentRect);
      paint(canvas);
    }
  });

  resized.observe(box);

  return () => {
    resized.disconnect();
  };
};

/**
 * A gradient of 1-bit dots that rises from the bottom of its parent while the pointer is over it.
 * The parent is positioned and has the `group` class, and what is written in it is `relative`.
 */
export const DitherGradient = () => {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(
    () =>
      canvasRef.current === null || boxRef.current === null
        ? undefined
        : keepPainted(canvasRef.current, boxRef.current),
    [],
  );

  return (
    <div
      ref={boxRef}
      aria-hidden
      className="from-muted/60 pointer-events-none absolute inset-0 overflow-hidden bg-linear-to-t to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100"
    >
      <canvas
        ref={canvasRef}
        className="max-w-none translate-y-1/3 opacity-15 transition-transform duration-500 ease-out [image-rendering:pixelated] group-hover:translate-y-0"
      />
    </div>
  );
};
