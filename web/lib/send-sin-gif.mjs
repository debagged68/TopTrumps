import { decompressFrames, parseGIF } from "gifuct-js";
import { GIFEncoder, applyPalette, quantize } from "gifenc";

function surface(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas unavailable");
  return ctx;
}

export async function makeSinGif(reactionUrl, label, cardImage) {
  const response = await fetch(reactionUrl);
  if (!response.ok) throw new Error("Reaction unavailable");
  const reaction = parseGIF(await response.arrayBuffer());
  const frames = decompressFrames(reaction, true);
  if (!frames.length) throw new Error("Reaction is empty");

  const cardScale = Math.min(404 / cardImage.width, 520 / cardImage.height);
  const cardWidth = Math.round(cardImage.width * cardScale);
  const cardHeight = Math.round(cardImage.height * cardScale);
  const inset = 16;
  const cardY = 48;
  const reactionX = inset, reactionY = cardY + cardHeight + 10;
  const reactionWidth = cardWidth, reactionHeight = cardHeight;
  const width = cardWidth + 2 * inset;
  const height = reactionY + reactionHeight + inset;
  const background = surface(width, height);
  background.textBaseline = "top";
  background.fillStyle = "#102935";
  background.fillRect(0, 0, width, height);
  background.fillStyle = "#f4c66d";
  background.font = "bold 17px Arial";
  background.fillText("TrumpThatQuote.com", inset, 16);
  background.drawImage(cardImage, inset, cardY, cardWidth, cardHeight);
  background.fillStyle = "#203c49";
  background.beginPath();
  background.roundRect(reactionX, reactionY, reactionWidth, reactionHeight, 13);
  background.fill();
  background.fillStyle = "#f4c66d";
  background.font = "bold 18px Arial";
  background.fillText(label, reactionX + 14, reactionY + 15);
  const animationY = reactionY + 47;
  const animationHeight = reactionHeight - 61;

  const output = surface(width, height);
  const animation = surface(reaction.lsd.width, reaction.lsd.height);
  const patch = surface(animation.canvas.width, animation.canvas.height);
  const encoder = GIFEncoder();
  const ratio = Math.min((reactionWidth - 24) / animation.canvas.width, animationHeight / animation.canvas.height);
  const imageWidth = Math.round(animation.canvas.width * ratio);
  const imageHeight = Math.round(animation.canvas.height * ratio);
  const backdropScale = Math.max(reactionWidth / animation.canvas.width, animationHeight / animation.canvas.height);
  const backdropWidth = Math.round(animation.canvas.width * backdropScale);
  const backdropHeight = Math.round(animation.canvas.height * backdropScale);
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
      output.save();
      output.beginPath();
      output.rect(reactionX + 1, animationY, reactionWidth - 2, animationHeight);
      output.clip();
      output.filter = "blur(16px) brightness(0.38)";
      output.drawImage(animation.canvas, reactionX + (reactionWidth - backdropWidth) / 2,
        animationY + (animationHeight - backdropHeight) / 2, backdropWidth, backdropHeight);
      output.restore();
      output.drawImage(animation.canvas, reactionX + (reactionWidth - imageWidth) / 2,
        animationY + (animationHeight - imageHeight) / 2, imageWidth, imageHeight);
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
