"use client";

import { useEffect, useRef } from "react";

import { fitCells, paintCells } from "./dither-canvas.ts";
import { ditherGradient } from "./dither-field.ts";

const keepPainted = (canvas: HTMLCanvasElement) => {
  const resized = new ResizeObserver(() => {
    fitCells(canvas);
    paintCells(canvas, ditherGradient(canvas));
  });

  resized.observe(canvas);

  return () => {
    resized.disconnect();
  };
};

/**
 * A gradient of 1-bit dots that rises from the bottom of its parent while the pointer is over it.
 * The parent is positioned and has the `group` class, and what is written in it is `relative`.
 */
export const DitherGradient = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => (canvasRef.current === null ? undefined : keepPainted(canvasRef.current)), []);

  return (
    <div
      aria-hidden
      className="from-muted/60 pointer-events-none absolute inset-0 overflow-hidden bg-linear-to-t to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100"
    >
      <canvas
        ref={canvasRef}
        className="size-full translate-y-1/3 opacity-15 transition-transform duration-500 ease-out [image-rendering:pixelated] group-hover:translate-y-0"
      />
    </div>
  );
};
