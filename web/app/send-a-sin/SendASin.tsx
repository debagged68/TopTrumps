"use client";

import { useEffect, useRef, useState } from "react";
import { SIN_NAMES, sinLabel, SIN_IMAGES } from "../components/SinBadge";
import { makeSinGif } from "../../lib/send-sin-gif.mjs";

type Quote = { quote: string; score: number };

export default function SendASin({ quotes, initialSin }: { quotes: Record<string, Quote>; initialSin: string }) {
  const [message, setMessage] = useState("");
  const [sin, setSin] = useState(initialSin);
  const [result, setResult] = useState<{ gif: Blob; url: string; description: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const pending = useRef(false);

  useEffect(() => () => {
    if (result) URL.revokeObjectURL(result.url);
  }, [result]);

  async function generate(event: React.FormEvent) {
    event.preventDefault();
    if (!message.trim() || !sin || pending.current) return;
    pending.current = true;
    setBusy(true);
    setFeedback("");
    setResult(null);
    try {
      const gif = await makeSinGif(message.trim(), sin, sinLabel(sin), quotes[sin]);
      setResult({
        gif,
        url: URL.createObjectURL(gif),
        description: `${message.trim()}. Donald Trump: “${quotes[sin].quote}” ${quotes[sin].score}/100 for ${sinLabel(sin)}.`,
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
          maxLength={120} required rows={3} aria-describedby="sin-message-limit" />
        <small id="sin-message-limit" className="muted">{message.length}/120 characters</small>
        <fieldset>
          <legend>Choose a reaction GIF</legend>
          <div className="send-sin-reactions">
            {SIN_NAMES.map((name) => (
              <label key={name}>
                <input type="radio" name="sin" value={name} checked={sin === name}
                  onChange={() => setSin(name)} required />
                <picture>
                  <source media="(prefers-reduced-motion: reduce)" srcSet={SIN_IMAGES[name]} />
                  <img src={`/reactions/share/${name.toLowerCase()}.gif`} alt="" />
                </picture>
                <span>{sinLabel(name)}</span>
              </label>
            ))}
          </div>
        </fieldset>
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
