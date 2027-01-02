"use client";

import { useEffect, useRef } from "react";
import { cn } from "cn";

import { fitCells, paintCells } from "./dither-canvas.ts";
import { ditherFrame } from "./dither-field.ts";
import type { SceneAlign } from "./space-scene.ts";

const FRAME_MS = 1000 / 15;

const play = (canvas: HTMLCanvasElement, align: SceneAlign) => {
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  let request = 0;
  let isSeen = false;
  let drawnAt = Number.NEGATIVE_INFINITY;

  const tick = (now: number) => {
    if (now - drawnAt >= FRAME_MS) {
      drawnAt = now;
      const { height, width } = canvas;
      const seconds = still.matches ? 0 : now / 1000;

      paintCells(canvas, ditherFrame({ align, height, seconds, width }));
    }

    request = isSeen && !still.matches ? requestAnimationFrame(tick) : 0;
  };

  const restart = () => {
    cancelAnimationFrame(request);
    drawnAt = Number.NEGATIVE_INFINITY;
    request = requestAnimationFrame(tick);
  };

  const resized = new ResizeObserver(() => {
    fitCells(canvas);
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
 * A scene in space in 1-bit dither: a ringed planet, two rockets in orbit and stars. It fills its
 * positioned parent, in the color of its text. Aligned right, it is the background of a section: it
 * keeps the left dark for what is written there, and is faint on a narrow screen, where text runs
 * all the way across. Centered, it fills a panel of its own. It rests out of view, and shows one
 * still frame to people who asked for less motion.
 */
export const Dither = ({
  align = "right",
  className,
}: {
  align?: SceneAlign;
  className?: string;
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(
    () => (canvasRef.current === null ? undefined : play(canvasRef.current, align)),
    [align],
  );

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-0 size-full [image-rendering:pixelated]",
        align === "right" ? "opacity-15 lg:opacity-40 xl:opacity-60" : "opacity-60",
        className,
      )}
    />
  );
};
