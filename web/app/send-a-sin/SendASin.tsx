"use client";

import { useEffect, useRef, useState } from "react";
import { toCanvas } from "html-to-image";
import PlayingCard, { type CardData } from "../components/PlayingCard";
import { SIN_NAMES, sinLabel, SIN_IMAGES } from "../components/SinBadge";
import { makeSinGif } from "../../lib/send-sin-gif.mjs";

type Quote = { card: CardData; score: number };

export default function SendASin({ quotes, initialSin }: { quotes: Record<string, Quote>; initialSin: string }) {
  const [message, setMessage] = useState("");
  const [sin, setSin] = useState(initialSin);
  const [result, setResult] = useState<{ gif: Blob; url: string; description: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [flipped, setFlipped] = useState(false);
  const pending = useRef(false);
  const preview = useRef<HTMLDivElement>(null);
  const chosen = quotes[sin];

  useEffect(() => () => {
    if (result) URL.revokeObjectURL(result.url);
  }, [result]);

  async function generate(event: React.FormEvent) {
    event.preventDefault();
    const cardFace = preview.current?.querySelector<HTMLElement>(".quote-front");
    if (!message.trim() || !chosen || !cardFace || pending.current) return;
    pending.current = true;
    setBusy(true);
    setFeedback("");
    setResult(null);
    try {
      const cardImage = await toCanvas(cardFace, {
        pixelRatio: 2,
        skipFonts: true,
        filter: (node) => !(node instanceof Element && node.classList.contains("quote-face-scores")),
        width: cardFace.offsetWidth,
        height: cardFace.offsetHeight,
        style: { position: "relative", inset: "auto", margin: "0", boxSizing: "border-box" },
      });
      const gif = await makeSinGif(message.trim(), sin, sinLabel(sin), chosen.score, cardImage);
      setResult({
        gif,
        url: URL.createObjectURL(gif),
        description: `${message.trim()}. Donald Trump: “${chosen.card.front}” ${chosen.score}/100 for ${sinLabel(sin)}.`,
      });
    } catch {
      setFeedback("The GIF couldn’t be created. Try again.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  async function copyGif() {
    if (!result) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/gif": result.gif })]);
      setFeedback("GIF copied. Paste it into your chat.");
    } catch {
      setFeedback("This browser can’t copy animated GIFs. Tap Download GIF to save and attach it.");
    }
  }

  return (
    <section className="challenge-panel send-sin-panel">
      <h1>Send a Sin</h1>
      <form onSubmit={generate}>
        <label htmlFor="sin-message">Your message</label>
        <textarea id="sin-message" value={message} onChange={(event) => setMessage(event.target.value)}
          disabled={busy} maxLength={120} required rows={3} aria-describedby="sin-message-limit" />
        <small id="sin-message-limit" className="muted">{message.length}/120 characters</small>
        <fieldset disabled={busy}>
          <legend>Choose a reaction GIF</legend>
          <div className="send-sin-reactions">
            {SIN_NAMES.map((name) => (
              <label key={name}>
                <input type="radio" name="sin" value={name} checked={sin === name}
                  onChange={() => { setSin(name); setFlipped(false); setResult(null); setFeedback(""); }} required />
                <picture>
                  <source media="(prefers-reduced-motion: reduce)" srcSet={SIN_IMAGES[name]} />
                  <img src={`/reactions/share/${name.toLowerCase()}.gif`} alt="" />
                </picture>
                <span>{sinLabel(name)}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {chosen && (
          <div className="send-sin-card-preview">
            <div className="hand-page response-card" ref={preview}>
              <PlayingCard
                key={chosen.card.id}
                card={chosen.card}
                owner="computer"
                tag="The Donald’s card"
                categories={SIN_NAMES}
                flipped={flipped}
                onFlip={() => setFlipped((face) => !face)}
                disabled={busy}
              />
            </div>
            <p className="response-flip-hint">{sinLabel(sin)} · {chosen.score}/100</p>
          </div>
        )}
        <button disabled={busy || !sin || !message.trim()} type="submit">
          {busy ? "Creating GIF…" : "Create GIF"}
        </button>
      </form>
      {result && (
        <div className="send-sin-result">
          <img src={result.url} alt={result.description} />
          <div className="send-sin-actions">
            <button type="button" onClick={copyGif}>Copy GIF</button>
            <a className="button-link" href={result.url} download="TrumpThatQuote-Send-a-Sin.gif">Download GIF</a>
          </div>
        </div>
      )}
      {feedback && <p role="status">{feedback}</p>}
    </section>
  );
}
