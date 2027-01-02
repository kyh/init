const CELL_PX = 3;

/** Gives the canvas one pixel for each cell of the dither, at the size it is shown. */
export const fitCells = (canvas: HTMLCanvasElement) => {
  canvas.width = Math.ceil(canvas.clientWidth / CELL_PX);
  canvas.height = Math.ceil(canvas.clientHeight / CELL_PX);
};

/** Draws the lit cells in the canvas's text color, and leaves the others clear. */
export const paintCells = (canvas: HTMLCanvasElement, cells: Uint8Array) => {
  const context = canvas.getContext("2d");
  const { height, width } = canvas;

  if (context === null || width === 0 || height === 0) {
    return;
  }

  const image = context.createImageData(width, height);

  for (const [cell, isLit] of cells.entries()) {
    image.data[cell * 4 + 3] = isLit * 255;
  }

  context.putImageData(image, 0, 0);
  context.globalCompositeOperation = "source-in";
  context.fillStyle = getComputedStyle(canvas).color;
  context.fillRect(0, 0, width, height);
  context.globalCompositeOperation = "source-over";
};
