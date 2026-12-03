import { GIFEncoder, applyPalette, quantize } from "gifenc";

export function makeSinGif(cardImage) {
  const scale = Math.min(404 / cardImage.width, 520 / cardImage.height);
  const width = Math.round(cardImage.width * scale);
  const height = Math.round(cardImage.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Canvas unavailable");
  context.drawImage(cardImage, 0, 0, width, height);

  const rgba = context.getImageData(0, 0, width, height).data;
  const palette = quantize(rgba, 256, { format: "rgba4444", oneBitAlpha: true });
  const transparentIndex = palette.findIndex((color) => color[3] === 0);
  const encoder = GIFEncoder();
  encoder.writeFrame(applyPalette(rgba, palette, "rgba4444"), width, height, {
    palette,
    repeat: -1,
    transparent: transparentIndex !== -1,
    transparentIndex: Math.max(0, transparentIndex),
  });
  encoder.finish();
  return new Blob([new Uint8Array(encoder.bytes())], { type: "image/gif" });
}
