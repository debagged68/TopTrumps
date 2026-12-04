// Use the native share sheet for card attachments, or hand the invitation to WhatsApp.
// Nothing here sends a message on the user's behalf.
import { cardArtwork } from "./packs";

export type ShareOutcome = "shared" | "whatsapp" | "cancelled";

// The quote is already on the shared image/preview; keep its caption short.
export function inviteText(url: string) {
  return `YOU HAVE BEEN CHALLENGED\n\nClick to play\n${url}`;
}

// A nudge goes to someone who is already in the game, so the plain challenge page is enough.
export function nudgeText(
  kind: "your_turn" | "played",
  from: string,
  url: string,
) {
  return kind === "your_turn"
    ? `👑 ${from} here: it's your turn on our TrumpThatQuote.com challenge.\n${url}`
    : `👑 ${from} here: I've played my card on our TrumpThatQuote.com challenge. Come and see who won:\n${url}`;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export async function copyCardImage(file: File): Promise<boolean> {
  try {
    await navigator.clipboard.write([new ClipboardItem({ [file.type]: file })]);
    return true;
  } catch {
    return false;
  }
}

export function whatsappUrl(text: string) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

// Opens WhatsApp with the message already written. The user still chooses the
// contact and taps send: web pages cannot post to WhatsApp on someone's behalf.
export function openWhatsApp(text: string): void {
  const url = whatsappUrl(text);
  const popup = window.open("", "_blank");
  if (popup) {
    popup.opener = null;
    popup.location.replace(url);
  } else {
    window.location.assign(url);
  }
}

// Render only the public quote front; no scores, selected sin or private credentials.
export async function prepareCardImage(card: {
  id?: string;
  front: string;
  speaker?: string;
  sourceUrl?: string;
  packId?: string;
}): Promise<File> {
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Image sharing unavailable");
  const width = 800,
    padding = 58,
    lineHeight = 44;
  canvas.width = width;
  ctx.font = "32px Georgia";
  const lines: string[] = [];
  let line = "";
  for (const word of `“${card.front}”`.split(/\s+/)) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width > width - padding * 2 && line) {
      lines.push(line);
      line = word;
    } else line = candidate;
  }
  if (line) lines.push(line);
  canvas.height = 620 + lines.length * lineHeight + (card.sourceUrl ? 28 : 0);
  ctx.fillStyle = "#fff5df";
  ctx.fillRect(0, 0, width, canvas.height);
  ctx.strokeStyle = "#cca453";
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, width - 12, canvas.height - 12);
  ctx.fillStyle = "#192b33";
  ctx.font = "bold 28px Arial";
  ctx.fillText("TrumpThatQuote.com · YOUR MOVE", padding, 62);
  const portrait = new Image();
  portrait.src = cardArtwork(card.id, card.speaker).src;
  await portrait.decode();
  ctx.fillStyle = "#132a34";
  ctx.fillRect(padding, 90, width - padding * 2, 400);
  const scale = Math.min(
    (width - padding * 2) / portrait.width,
    400 / portrait.height,
  );
  ctx.drawImage(
    portrait,
    (width - portrait.width * scale) / 2,
    90 + (400 - portrait.height * scale) / 2,
    portrait.width * scale,
    portrait.height * scale,
  );
  ctx.fillStyle = "#192b33";
  ctx.font = "32px Georgia";
  lines.forEach((text, i) => ctx.fillText(text, padding, 548 + i * lineHeight));
  ctx.font = "22px Arial";
  ctx.fillText(
    card.speaker || "Donald Trump",
    padding,
    570 + lines.length * lineHeight,
  );
  if (card.sourceUrl) {
    ctx.font = "20px Arial";
    ctx.fillText(
      `Verified quote · ${new URL(card.sourceUrl).hostname.replace(/^www\./, "")}`,
      padding,
      600 + lines.length * lineHeight,
      width - padding * 2,
    );
  }
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(Error("Image unavailable"))),
      "image/png",
    ),
  );
  return new File([blob], "toptrumps-challenge.png", { type: "image/png" });
}
export async function shareCard(
  text: string,
  file: File | null,
): Promise<ShareOutcome> {
  if (file && navigator.canShare?.({ files: [file], text })) {
    try {
      await navigator.share({ files: [file], text });
      return "shared";
    } catch (e) {
      if ((e as Error).name === "AbortError") return "cancelled";
    }
  }
  openWhatsApp(text);
  return "whatsapp";
}
