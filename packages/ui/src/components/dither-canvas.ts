const DOT_PX = 1.5;

/**
 * Gives the canvas one pixel for each dot of the dither. A dot is a whole number of the screen's
 * own pixels, or the pattern would look uneven, so the canvas can stick out of its parent a bit.
 */
export const fitDots = (canvas: HTMLCanvasElement, { height, width }: DOMRectReadOnly) => {
  const dot = Math.max(1, Math.round(DOT_PX * devicePixelRatio)) / devicePixelRatio;

  canvas.width = Math.ceil(width / dot);
  canvas.height = Math.ceil(height / dot);
  canvas.style.width = `${canvas.width * dot}px`;
  canvas.style.height = `${canvas.height * dot}px`;

  return dot;
};
