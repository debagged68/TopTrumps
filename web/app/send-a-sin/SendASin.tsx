"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Lock, X } from "lucide-react";
import { toCanvas } from "html-to-image";
import PlayingCard from "../components/PlayingCard";
import { SIN_IMAGES, SIN_NAMES, sinLabel } from "../components/SinBadge";
import team from "../../data/team.json";
import { PRESIDENT_PORTRAIT } from "../../lib/packs.mjs";
import { usePersonAccess } from "../../lib/person-access";
import { makeSinGif } from "../../lib/send-sin-gif.mjs";

const DONALD = { name: "Donald Trump", portrait: "/portraits/donald-trump.webp" };
const PRESIDENT = { name: "President Donald", portrait: PRESIDENT_PORTRAIT };
const DONALD_SINS = SIN_NAMES.map((sin) => ({
  name: `Donald · ${sinLabel(sin)}`,
  portrait: `/portraits/send-a-sin/donald-${sin.toLowerCase()}.webp`,
}));
const FREE_CHARACTERS = [DONALD, PRESIDENT, ...DONALD_SINS];
const PEOPLE = [...FREE_CHARACTERS, ...team
  .filter((person) => person.name !== DONALD.name && person.playableCount > 0)
  .sort((a, b) => b.quoteCount - a.quoteCount || a.name.localeCompare(b.name))];

export default function SendASin({ sin }: { sin: string }) {
  const [person, setPerson] = useState<typeof DONALD | null>(null);
  const [message, setMessage] = useState("");
  const { person: hasPersonAccess } = usePersonAccess();
  const reactionUrl = `/reactions/share/${sin.toLowerCase()}.gif`;
  const [result, setResult] = useState<{ gif: Blob; url: string; description: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const pending = useRef(false);
  const preview = useRef<HTMLDivElement>(null);

  useEffect(() => () => {
    if (result) URL.revokeObjectURL(result.url);
  }, [result]);

  async function generate(event: React.FormEvent) {
    event.preventDefault();
    const cardFace = preview.current?.querySelector<HTMLElement>(".quote-front");
    if (!person || !message.trim() || !cardFace || pending.current) return;
    pending.current = true;
    setBusy(true);
    setFeedback("");
    setResult(null);
    try {
      const cardImage = await toCanvas(cardFace, {
        pixelRatio: 2,
        skipFonts: true,
        width: cardFace.offsetWidth,
        height: cardFace.offsetHeight,
        style: { position: "relative", inset: "auto", margin: "0", boxSizing: "border-box" },
      });
      const gif = await makeSinGif(reactionUrl, sinLabel(sin), cardImage);
      setResult({
        gif,
        url: URL.createObjectURL(gif),
        description: `${person.name} card with your message: ${message.trim()}. Reaction: ${sinLabel(sin)}.`,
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
        <label htmlFor="sin-message">Your message</label>
        <textarea id="sin-message" value={message} onChange={(event) => { setMessage(event.target.value); setResult(null); setFeedback(""); }}
          disabled={busy} maxLength={120} required rows={3} aria-describedby="sin-message-limit" />
        <small id="sin-message-limit" className="muted">{message.length}/120 characters</small>
        {person && (
          <div className="send-sin-card-preview">
            <div className="hand-page response-card" ref={preview}>
              <PlayingCard
                card={{ id: "send-a-sin", label: "", front: message.trim() || "Your message goes here.", speaker: person.name }}
                portrait={person.portrait}
                owner="computer"
                tag="Your message"
                categories={[]}
                flipped={false}
                onFlip={() => {}}
                disabled={busy}
              />
            </div>
            <picture className="response-card send-sin-reaction-preview">
              {SIN_IMAGES[sin] && <source media="(prefers-reduced-motion: reduce)" srcSet={SIN_IMAGES[sin]} />}
              <img src={reactionUrl} alt={sinLabel(sin)} />
            </picture>
          </div>
        )}
        <button disabled={busy || !person || !message.trim()} type="submit">
          {busy ? "Creating GIF…" : "Create GIF"}
        </button>
      </form>
      {result && (
        <div className="send-sin-result">
          <img src={result.url} alt={result.description} />
          <div className="send-sin-actions">
            <button type="button" onClick={shareGif}>Share GIF</button>
            <button type="button" onClick={copyGif}>Copy GIF</button>
            <a className="button-link" href={result.url} download="TrumpThatQuote-Send-a-Sin.gif">Download GIF</a>
          </div>
        </div>
      )}
      {feedback && <p role="status">{feedback}</p>}
    </section>
  );
}
