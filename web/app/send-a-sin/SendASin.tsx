"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { Crown, Lock, X } from "lucide-react";
import { toCanvas } from "html-to-image";
import PlayingCard from "../components/PlayingCard";
import { sinLabel, sinTitle } from "../components/SinBadge";
import team from "../../data/team.json";
import { PRESIDENT_PORTRAIT } from "../../lib/packs.mjs";
import { usePersonAccess } from "../../lib/person-access";
import { makeSinCardFiles } from "../../lib/send-sin-gif.mjs";

type Character = { name: string; portrait: string; headline?: string };

const DONALD = { name: "Donald Trump", portrait: "/portraits/donald-trump.webp" };
const PRESIDENT = { name: "President Donald", portrait: PRESIDENT_PORTRAIT };
const LOSERS = { name: "Donald · Losers!", headline: "Losers!", portrait: "/portraits/send-a-sin/donald-losers.webp" };
const DONALD_SINS = ["Pride", "Greed", "Lust", "Envy", "Gluttony", "Wrath", "Stupidity"].map((sin) => ({
  name: `Donald · ${sin === "Greed" ? sin : sinLabel(sin)}`,
  headline: sin === "Greed" ? sin : sinTitle(sin),
  portrait: `/portraits/send-a-sin/donald-${sin.toLowerCase()}.webp`,
}));
const FREE_CHARACTERS = [DONALD, PRESIDENT, LOSERS, ...DONALD_SINS];
const PEOPLE = [...FREE_CHARACTERS, ...team
  .filter((person) => person.name !== DONALD.name && person.playableCount > 0)
  .sort((a, b) => b.quoteCount - a.quoteCount || a.name.localeCompare(b.name))];

export default function SendASin({ initialSin }: { initialSin: string }) {
  const [person, setPerson] = useState<Character>(() =>
    initialSin === "Greed"
      ? LOSERS
      : DONALD_SINS.find((choice) => choice.name === `Donald · ${sinLabel(initialSin)}`) ?? DONALD,
  );
  const headline = person.headline ?? sinTitle(initialSin);
  const [message, setMessage] = useState("");
  const { person: hasPersonAccess } = usePersonAccess();
  const [result, setResult] = useState<{ gif: Blob; png: Blob; url: string; description: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const pending = useRef(false);
  const preview = useRef<HTMLDivElement>(null);

  useEffect(() => () => {
    if (result) URL.revokeObjectURL(result.url);
  }, [result]);

  async function generate(event: React.FormEvent) {
    event.preventDefault();
    if (!message.trim() || pending.current) return;
    pending.current = true;
    flushSync(() => setBusy(true));
    setFeedback("");
    setResult(null);
    try {
      const cardFace = preview.current?.querySelector<HTMLElement>(".quote-front");
      const portrait = cardFace?.querySelector<HTMLImageElement>(".portrait img");
      if (!cardFace || !portrait) throw new Error("Card unavailable");
      await portrait.decode();
      const cardBounds = cardFace.getBoundingClientRect();
      const portraitBounds = portrait.getBoundingClientRect();
      const cardImage = await toCanvas(cardFace, {
        pixelRatio: 2,
        skipFonts: true,
        filter: (node) => node !== portrait,
        width: cardFace.offsetWidth,
        height: cardFace.offsetHeight,
        style: { position: "relative", inset: "auto", margin: "0", boxSizing: "border-box" },
      });
      // Draw the decoded portrait directly so export does not depend on SVG image embedding.
      const context = cardImage.getContext("2d");
      if (!context) throw new Error("Canvas unavailable");
      const xRatio = cardImage.width / cardBounds.width;
      const yRatio = cardImage.height / cardBounds.height;
      const width = portraitBounds.width * xRatio;
      const height = portraitBounds.height * yRatio;
      const x = (portraitBounds.left - cardBounds.left) * xRatio;
      const y = (portraitBounds.top - cardBounds.top) * yRatio;
      const scale = Math.max(width / portrait.naturalWidth, height / portrait.naturalHeight);
      const imageWidth = portrait.naturalWidth * scale;
      const imageHeight = portrait.naturalHeight * scale;
      context.save();
      context.beginPath();
      context.roundRect(x, y, width, height, 6 * xRatio);
      context.clip();
      context.drawImage(portrait, x + (width - imageWidth) / 2, y + (height - imageHeight) * 0.35, imageWidth, imageHeight);
      context.restore();
      const { gif, png } = await makeSinCardFiles(cardImage);
      setResult({
        gif,
        png,
        url: URL.createObjectURL(gif),
        description: `${person.name} card with your message: ${message.trim()}.`,
      });
    } catch {
      setFeedback("The GIF couldn’t be created. Try again.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  async function copyImage() {
    if (!result) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": result.png })]);
      setFeedback("Card image copied. Paste it into your chat.");
    } catch {
      setFeedback("Couldn’t copy the card image. Tap Download GIF to save and attach it.");
    }
  }

  async function shareGif() {
    if (!result) return;
    const file = new File([result.gif], "TrumpThatQuote-Send-a-Sin.gif", { type: "image/gif" });
    if (!navigator.canShare?.({ files: [file] })) {
      setFeedback("Download the GIF, then attach it in Messages or WhatsApp.");
      return;
    }
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        setFeedback("Download the GIF, then attach it in Messages or WhatsApp.");
      }
    }
  }

  return (
    <section className="challenge-panel send-sin-panel">
      <div className="send-sin-heading">
        <h1>Send a Sin</h1>
        <Link className="button-link secondary send-sin-exit" href="/#home-sin-heading">
          <X size={17} aria-hidden="true" />Exit
        </Link>
      </div>
      <form onSubmit={generate}>
        <fieldset className="send-sin-people" disabled={busy}>
          <legend>Choose a character</legend>
          <div className="send-sin-people-grid">
            {PEOPLE.map((choice) => {
              const locked = !FREE_CHARACTERS.includes(choice) && !hasPersonAccess;
              return (
                <button type="button" key={choice.name} className="send-sin-person"
                  disabled={locked} aria-label={locked ? `${choice.name}, locked` : choice.name}
                  aria-pressed={person?.name === choice.name} onClick={() => { setPerson(choice); setResult(null); setFeedback(""); }}>
                  <img src={choice.portrait} alt="" loading="lazy" />
                  <span>{choice.name}</span>
                  {locked && <Lock size={15} aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </fieldset>
        {!hasPersonAccess && <Link className="send-sin-unlock" href="/packs#person-access">Unlock characters with Person access</Link>}
        <div className="send-sin-card-preview">
          <div className="hand-page response-card" ref={preview}>
            <PlayingCard
              card={{ id: "send-a-sin", label: "", front: message.trim(), speaker: person.name }}
              portrait={person.portrait}
              caption={busy ? undefined : (
                <textarea aria-label="Your message" placeholder="Type your message here…" value={message}
                  onChange={(event) => { setMessage(event.target.value); setResult(null); setFeedback(""); }}
                  maxLength={120} required rows={3} />
              )}
              owner="computer"
              showAttribution={false}
              frontHeader={(
                <header className="send-sin-card-header">
                  <Link href="/"><Crown size={18} aria-hidden="true" />TrumpThatQuote.com</Link>
                  <strong>{headline}</strong>
                </header>
              )}
              tag={headline}
              categories={[]}
              flipped={false}
              onFlip={() => {}}
              disabled={busy}
            />
          </div>
        </div>
        <button disabled={busy || !message.trim()} type="submit">
          {busy ? "Creating GIF…" : "Create GIF"}
        </button>
      </form>
      {result && (
        <div className="send-sin-result">
          <img src={result.url} alt={result.description} />
          <div className="send-sin-actions">
            <button type="button" onClick={shareGif}>Share GIF</button>
            <button type="button" onClick={copyImage}>Copy image</button>
            <a className="button-link" href={result.url} download="TrumpThatQuote-Send-a-Sin.gif">Download GIF</a>
          </div>
        </div>
      )}
      {feedback && <p role="status">{feedback}</p>}
    </section>
  );
}
