"use client";
import { useState } from "react";
import Link from "next/link";

export default function FeedbackForm() {
  const [category, setCategory] = useState("feedback");
  const [message, setMessage] = useState("");
  const [source, setSource] = useState("");
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, message, source: category === "quote" ? source : "", website }) });
      const result = await response.json();
      if (!response.ok || !result.received) throw new Error(result.error || "Could not send feedback. Please try again.");
      setSent(true);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not send feedback. Please try again."); }
    finally { setBusy(false); }
  }
  if (sent) return <div className="feedback-success" role="status"><h2>Thank you!</h2><p>Your suggestion has been sent to the site creator for review.</p><Link href="/" className="button-link">Back to the game</Link><button type="button" className="secondary" onClick={() => { setMessage(""); setSource(""); setSent(false); }}>Send another</button></div>;
  return <form className="feedback-form" onSubmit={send}>
    <label htmlFor="feedback-category">What would you like to share?</label>
    <select id="feedback-category" value={category} onChange={e => setCategory(e.target.value)}>
      <option value="feedback">Feedback about the game</option><option value="quote">A funny or outrageous quote</option><option value="idea">An idea for the site</option>
    </select>
    <label htmlFor="feedback-message">{category === "quote" ? "Quote and who said it" : "Your suggestion or feedback"}</label>
    <textarea id="feedback-message" required minLength={3} maxLength={1000} rows={4} value={message} onChange={e => setMessage(e.target.value)} placeholder={category === "quote" ? "Quote, speaker and context…" : "Tell us what you think…"} />
    {category === "quote" && <><label htmlFor="feedback-source">Source link (optional)</label><input id="feedback-source" type="url" maxLength={400} value={source} onChange={e => setSource(e.target.value)} placeholder="https://…" /></>}
    <div hidden><label htmlFor="feedback-website">Website</label><input id="feedback-website" tabIndex={-1} autoComplete="off" value={website} onChange={e => setWebsite(e.target.value)} /></div>
    <p className="feedback-privacy">No account needed. Please don’t include personal details. Suggestions are reviewed before anything is published.</p>
    {error && <p role="alert" className="form-error">{error}</p>}
    <button type="submit" disabled={busy || message.trim().length < 3}>{busy ? "Sending…" : "Send to the site creator"}</button>
  </form>;
}
