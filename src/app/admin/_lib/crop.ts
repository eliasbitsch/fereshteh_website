/** Shape of the cover pictures on the website. */
const FRAME = 16 / 9;

export interface CropView {
  /** width / height of the picture */
  ratio: number;
  /** 1 = as much of the picture as the frame can show */
  zoom: number;
  /** Centre of the visible part, as fractions of the picture. */
  x: number;
  y: number;
}

/** Visible part, as fractions of the picture. */
const sizeOf = ({ ratio, zoom }: Pick<CropView, "ratio" | "zoom">) => ({
  width: Math.min(1, FRAME / ratio) / zoom,
  height: Math.min(1, ratio / FRAME) / zoom,
});

const keepInside = (centre: number, size: number) =>
  Math.min(1 - size / 2, Math.max(size / 2, centre));

function limit(view: CropView): CropView {
  const { width, height } = sizeOf(view);
  return {
    ...view,
    x: keepInside(view.x, width),
    y: keepInside(view.y, height),
  };
}

export const startView = (ratio: number): CropView => ({
  ratio,
  zoom: 1,
  x: 0.5,
  y: 0.5,
});

export const zoomView = (view: CropView, zoom: number): CropView =>
  limit({ ...view, zoom });

/** Moves the picture by fractions of the frame. */
export function moveView(view: CropView, dx: number, dy: number): CropView {
  const { width, height } = sizeOf(view);
  return limit({ ...view, x: view.x - dx * width, y: view.y - dy * height });
}

/** x, y, width and height for the server. */
export function cropOf(view: CropView): [number, number, number, number] {
  const { width, height } = sizeOf(view);
  return [
    Math.max(0, view.x - width / 2),
    Math.max(0, view.y - height / 2),
    width,
    height,
  ];
}

export function imageStyle(view: CropView) {
  const [x, y, width, height] = cropOf(view);
  return {
    left: `${(-x / width) * 100}%`,
    top: `${(-y / height) * 100}%`,
    width: `${100 / width}%`,
    height: `${100 / height}%`,
  };
}
