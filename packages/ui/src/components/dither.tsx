"use client";

import { useEffect, useRef } from "react";
import { cn } from "cn";

import { fitDots } from "./dither-canvas.ts";
import { FRAGMENT_SHADER, RIPPLES, VERTEX_SHADER } from "./dither-shader.ts";

type Align = "corner" | "left" | "right";

interface Ripple {
  readonly x: number;
  readonly y: number;
  readonly at: number;
}

const FRAME_MS = 1000 / 15;

const STILL_AT = 3;

const SPOTS = {
  corner: { down: 0.72, size: 0.33, tall: 0.6, x: 0.78 },
  left: { down: 0.5, size: 0.28, tall: 0.4, x: 0.196 },
  right: { down: 0.8, size: 0.19, tall: 0.6, x: 0.91 },
} satisfies Record<Align, { down: number; size: number; tall: number; x: number }>;

const shaderOf = (gl: WebGL2RenderingContext, type: GLenum, source: string) => {
  const shader = gl.createShader(type);

  if (shader !== null) {
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
  }

  return shader;
};

const colorOf = (element: HTMLElement) => {
  const context = document.createElement("canvas").getContext("2d");

  if (context === null) {
    return [1, 1, 1];
  }

  context.fillStyle = getComputedStyle(element).color;
  context.fillRect(0, 0, 1, 1);

  return [...context.getImageData(0, 0, 1, 1).data.subarray(0, 3)].map((part) => part / 255);
};

const keepContext = (event: Event) => {
  event.preventDefault();
};

const painterFor = (canvas: HTMLCanvasElement, align: Align) => {
  const gl = canvas.getContext("webgl2", { antialias: false, powerPreference: "low-power" });
  const program = gl?.createProgram();

  if (!gl || !program) {
    return null;
  }

  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX_SHADER],
    [gl.FRAGMENT_SHADER, FRAGMENT_SHADER],
  ] as const) {
    const shader = shaderOf(gl, type, source);

    if (shader !== null) {
      gl.attachShader(program, shader);
    }
  }

  gl.linkProgram(program);

  if (gl.getProgramParameter(program, gl.LINK_STATUS) !== true) {
    return null;
  }

  const place = (name: string) => gl.getUniformLocation(program, name);

  const places = {
    center: place("center"),
    color: place("color"),
    grid: place("grid"),
    radius: place("radius"),
    ripples: place("ripples"),
    seconds: place("seconds"),
    textUntil: place("textUntil"),
  };

  return (seconds: number, ripples: readonly Ripple[]) => {
    const { height, width } = canvas;
    const { down, size, tall, x } = SPOTS[align];

    const waves = Array.from({ length: RIPPLES }, (_, index) => {
      const ripple = ripples[index];

      return ripple === undefined ? [0, 0, -1] : [ripple.x, ripple.y, seconds - ripple.at];
    });

    gl.viewport(0, 0, width, height);
    gl.useProgram(program);
    gl.uniform2f(places.grid, width, height);
    gl.uniform2f(places.center, width * x, height * (1 - down));
    gl.uniform1f(places.radius, Math.min(height * tall, width * size));
    gl.uniform1f(places.seconds, seconds);
    gl.uniform1f(places.textUntil, align === "right" ? 0.45 : 0);
    gl.uniform3fv(places.color, colorOf(canvas));
    gl.uniform3fv(places.ripples, waves.flat());
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
};

const play = (canvas: HTMLCanvasElement, box: HTMLElement, align: Align) => {
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  let paint: ReturnType<typeof painterFor> = null;
  let request = 0;
  let isSeen = false;
  let dot = 1;
  let drawnAt = Number.NEGATIVE_INFINITY;
  let ripples: Ripple[] = [];

  const tick = (now: number) => {
    if (now - drawnAt >= FRAME_MS) {
      drawnAt = now;
      paint ??= painterFor(canvas, align);
      paint?.(still.matches ? STILL_AT : now / 1000, still.matches ? [] : ripples);
    }

    request = still.matches ? 0 : requestAnimationFrame(tick);
  };

  const restart = () => {
    cancelAnimationFrame(request);
    drawnAt = Number.NEGATIVE_INFINITY;
    request = isSeen ? requestAnimationFrame(tick) : 0;
  };

  const resized = new ResizeObserver(([entry]) => {
    if (entry !== undefined) {
      dot = fitDots(canvas, entry.contentRect);
      restart();
    }
  });

  const seen = new IntersectionObserver(([entry]) => {
    isSeen = entry?.isIntersecting ?? false;
    restart();
  });

  const ripple = ({ clientX, clientY }: PointerEvent) => {
    const { bottom, left, right, top } = box.getBoundingClientRect();

    if (clientX > left && clientX < right && clientY > top && clientY < bottom) {
      const y = canvas.height - (clientY - top) / dot;

      ripples = [{ at: performance.now() / 1000, x: (clientX - left) / dot, y }, ...ripples];
      ripples.length = Math.min(ripples.length, RIPPLES);
    }
  };

  const restore = () => {
    paint = null;
    restart();
  };

  resized.observe(box);
  seen.observe(box);
  still.addEventListener("change", restart);
  addEventListener("pointerdown", ripple);
  canvas.addEventListener("webglcontextlost", keepContext);
  canvas.addEventListener("webglcontextrestored", restore);

  return () => {
    cancelAnimationFrame(request);
    resized.disconnect();
    seen.disconnect();
    still.removeEventListener("change", restart);
    removeEventListener("pointerdown", ripple);
    canvas.removeEventListener("webglcontextlost", keepContext);
    canvas.removeEventListener("webglcontextrestored", restore);
  };
};

/**
 * A ringed planet that turns in a night sky, in 1-bit dither. A press sends a ripple through the
 * sky. It fills its positioned parent, in the color of its text. The edges crop the planet.
 * Aligned right, it is the background of a section: the planet is at the bottom right, the sky keeps
 * clear of the text on the left, and on a narrow screen, where text runs all the way across, it is
 * faint. `corner` is the same crop for a band with no text in it, and `left` is for a panel. It
 * rests out of view, and shows one still frame to people who asked for less motion. Without WebGL
 * it shows nothing.
 */
export const Dither = ({ align = "right", className }: { align?: Align; className?: string }) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(
    () =>
      canvasRef.current === null || boxRef.current === null
        ? undefined
        : play(canvasRef.current, boxRef.current, align),
    [align],
  );

  return (
    <div
      ref={boxRef}
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-0 overflow-hidden",
        align === "right" ? "opacity-10 lg:opacity-25" : "opacity-25",
        className,
      )}
    >
      <canvas ref={canvasRef} className="max-w-none [image-rendering:pixelated]" />
    </div>
  );
};
