import { decompressFrames, parseGIF } from "gifuct-js";
import { GIFEncoder, applyPalette, quantize } from "gifenc";

function wrap(ctx, text, width) {
  const lines = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= width) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = "";
    for (const letter of word) {
      if (ctx.measureText(line + letter).width > width && line) {
        lines.push(line);
        line = "";
      }
      line += letter;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawText(ctx, text, x, y, width, maxHeight, size) {
  let lines;
  do {
    ctx.font = `bold ${size}px Georgia, serif`;
    lines = wrap(ctx, text, width);
    if (lines.length * (size + 4) <= maxHeight) break;
    size--;
  } while (size > 12);
  lines.forEach((line, index) => ctx.fillText(line, x, y + index * (size + 4)));
}

function surface(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas unavailable");
  return ctx;
}

export async function makeSinGif(message, sin, label, score, cardImage) {
  const reactionUrl = `/reactions/share/${sin.toLowerCase()}.gif`;
  const response = await fetch(reactionUrl);
  if (!response.ok) throw new Error("Reaction unavailable");
  const reaction = parseGIF(await response.arrayBuffer());
  const frames = decompressFrames(reaction, true);
  if (!frames.length) throw new Error("Reaction is empty");

  const width = 640, height = 640;
  const cardScale = Math.min(350 / cardImage.width, 466 / cardImage.height);
  const cardWidth = Math.round(cardImage.width * cardScale);
  const cardHeight = Math.round(cardImage.height * cardScale);
  const reactionX = 394, reactionY = 255, reactionWidth = 226, reactionHeight = 205;
  const background = surface(width, height);
  background.textBaseline = "top";
  background.fillStyle = "#102935";
  background.fillRect(0, 0, width, height);
  background.fillStyle = "#f4c66d";
  background.font = "bold 19px Arial";
  background.fillText("TrumpThatQuote.com", 22, 18);
  background.fillStyle = "#fff2d7";
  drawText(background, message, 22, 53, 596, 73, 25);
  background.drawImage(cardImage, 20 + (350 - cardWidth) / 2, 136 + (466 - cardHeight) / 2, cardWidth, cardHeight);
  background.fillStyle = "#203c49";
  background.fillRect(reactionX, reactionY, reactionWidth, reactionHeight);
  background.fillStyle = "#f4c66d";
  background.font = "bold 18px Arial";
  background.fillText(label, reactionX, 481);
  background.fillStyle = "#fff2d7";
  background.fillText(`${score}/100`, reactionX, 510);

  const output = surface(width, height);
  const animation = surface(reaction.lsd.width, reaction.lsd.height);
  const patch = surface(animation.canvas.width, animation.canvas.height);
  const encoder = GIFEncoder();
  const ratio = Math.min(reactionWidth / animation.canvas.width, reactionHeight / animation.canvas.height);
  const imageWidth = Math.round(animation.canvas.width * ratio);
  const imageHeight = Math.round(animation.canvas.height * ratio);
  const stride = Math.ceil(frames.length / 26);
  let delay = 0;
  let rgba;

  for (const [index, frame] of frames.entries()) {
    const { left, top, width: w, height: h } = frame.dims;
    const before = frame.disposalType === 3
      ? animation.getImageData(0, 0, animation.canvas.width, animation.canvas.height)
      : null;
    patch.clearRect(0, 0, w, h);
    patch.putImageData(new ImageData(frame.patch, w, h), 0, 0);
    animation.drawImage(patch.canvas, 0, 0, w, h, left, top, w, h);
    if (index % stride === 0) {
      output.drawImage(background.canvas, 0, 0);
      output.drawImage(animation.canvas, reactionX + (reactionWidth - imageWidth) / 2,
        reactionY + (reactionHeight - imageHeight) / 2, imageWidth, imageHeight);
      rgba = output.getImageData(0, 0, width, height).data;
    }
    delay += Math.max(frame.delay || 100, 30);
    if ((index + 1) % stride === 0 || index === frames.length - 1) {
      const palette = quantize(rgba, 128);
      encoder.writeFrame(applyPalette(rgba, palette), width, height, { palette, delay });
      delay = 0;
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    if (frame.disposalType === 2) animation.clearRect(left, top, w, h);
    if (before) animation.putImageData(before, 0, 0);
  }
  encoder.finish();
  return new Blob([new Uint8Array(encoder.bytes())], { type: "image/gif" });
}
