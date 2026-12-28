"use client";
import FriendUpgrade from "./FriendUpgrade";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  BellOff,
  Copy,
  Crown,
  MessageCircle,
  Send,
  X,
} from "lucide-react";
import CardHand from "../components/CardHand";
import RoundHand from "../components/RoundHand";
import PackPicker from "../components/PackPicker";
import AccountMenu from "../components/AccountMenu";
import FeedbackLink from "../components/FeedbackLink";
import CardKey from "../components/CardKey";
import RoundResult from "../components/RoundResult";
import RoundCelebration from "../components/RoundCelebration";
import { api, daysLeft, STATUS_TEXT } from "../../lib/challenge-client";
import {
  inviteText,
  nudgeText,
  shareCard,
  prepareCardImage,
  copyText,
  copyCardImage,
  openWhatsApp,
} from "../../lib/share";
import { challengeUpdateMessage } from "../../lib/challenge-notifications.mjs";
import { alertUser, unlockAudio, soundOn, setSound } from "../../lib/alert";

export default function ChallengeRoom({ id }: { id: string }) {
  const [view, setView] = useState<any>(null),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false);
  const [packs, setPacks] = useState<string[]>([]),
    [sound, setSoundState] = useState(true);
  const [celebrate, setCelebrate] = useState<"win" | "loss" | "draw" | null>(
      null,
    ),
    [shareUrl, setShareUrl] = useState(""),
    [shareFile, setShareFile] = useState<File | null>(null),
    [rematch, setRematch] = useState<any>(null);
  useEffect(() => setSoundState(soundOn()), []);
  const pending = useRef(false),
    lastStatus = useRef("");
  const load = useCallback(async () => {
    const r = await api("GET", `/api/challenges/${id}`);
    if (r.ok) {
      const update = challengeUpdateMessage(
        lastStatus.current ? { status: lastStatus.current } : null,
        r.data,
      );
      if (update) alertUser(update);
      lastStatus.current = r.data.status;
      setView(r.data);
      setError("");
    } else setError(r.data.error || "Challenge unavailable on this browser.");
  }, [id]);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") void load();
    };
    const timer = setInterval(refresh, 10000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [load]);
  useEffect(() => {
    const unlock = () => unlockAudio();
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);
  useEffect(() => {
    if (!celebrate) return;
    const timer = setTimeout(() => setCelebrate(null), 2200);
    return () => clearTimeout(timer);
  }, [celebrate]);
  useEffect(() => {
    if (view?.status !== "completed") return;
    const ping = async () => {
      if (document.visibilityState !== "visible") return;
      const r = await api("POST", `/api/challenges/${id}/live`, {
        action: "ping",
      });
      if (r.ok) setRematch(r.data.rematch);
    };
    void ping();
    const timer = setInterval(ping, 10000);
    return () => clearInterval(timer);
  }, [id, view?.status]);
  // Prepare before the share tap, keeping the native share call inside a fresh user gesture.
  useEffect(() => {
    if (view?.status !== "awaiting_reply") return;
    let alive = true;
    void api("GET", `/api/challenges/${id}/invitation`).then(async (r) => {
      if (!r.ok || !alive) return;
      try {
        const file = await prepareCardImage(view.card);
        if (alive) setShareFile(file);
      } catch {
        // WhatsApp can still open the invitation link if the file cannot be prepared.
      }
      if (alive) setShareUrl(new URL(r.data.path, window.location.origin).toString());
    });
    return () => {
      alive = false;
    };
  }, [id, view?.status]);
  const [upgrade, setUpgrade] = useState(false);
  async function act(path: string, body: unknown = {}) {
    if (pending.current) return null;
    pending.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const r = await api("POST", `/api/challenges/${id}/${path}`, body);
      if (!r.ok) {
        setUpgrade(r.data.code === "free_used");
        setError(r.data.error || "Please try again.");
        if (r.status === 409 || r.status === 410) void load();
        return null;
      }
      lastStatus.current = r.data.status;
      setView(r.data);
      return r.data;
    } catch {
      setError("Connection lost. Try again; your cards are saved.");
      return null;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  async function takeDeal() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      const r = await api("POST", `/api/challenges/${id}/live`, {
        action: "request",
      });
      if (r.ok) setRematch(r.data.rematch);
      else { setUpgrade(r.data.code === "free_used"); setError(r.data.error); }
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  async function reveal() {
    const data = await act("reveal");
    if (data?.result) setCelebrate(data.result.outcome);
  }
  function inviteMessage() {
    return inviteText(shareUrl);
  }
  async function share() {
    const outcome = await shareCard(inviteMessage(), shareFile);
    setNotice(
      outcome === "shared"
        ? "Your challenge is saved. Your friend can respond later."
        : outcome === "whatsapp"
          ? "Choose a contact in WhatsApp. Copy the card image and paste it into the chat to include the picture."
          : "",
    );
  }
  if (!view)
    return (
      <main className="challenge-page">
        <Header />
        <section className="challenge-panel">
          <h1>{error ? "Challenge unavailable" : "Loading your cards…"}</h1>
          {error && <p>{error}</p>}
          <Link href="/challenges">My challenges</Link>
        </section>
      </main>
    );
  const opponent = view.opponentName || "Your friend",
    revealed = !!view.result;
  const choosing = view.status === "draft" || view.status === "your_turn";
  const cards = view.cards?.length ? view.cards : view.card ? [view.card] : [];
  const needsHand = choosing && !cards.length;
  const resultReady = view.status === "result_ready";
  const showHand = (choosing && !needsHand) || resultReady;
  const cancelButton = (
    <button
      className="secondary compact-cancel"
      disabled={busy}
      aria-label={view.role === "sender" ? "Cancel challenge" : "Decline challenge"}
      onClick={() => {
        if (confirm("End this challenge without a result?"))
          void act(view.role === "sender" ? "cancel" : "decline");
      }}
    >
      <X size={18} />
    </button>
  );
  const status = STATUS_TEXT[view.status] || view.status;
  return (
    <main
      className={
        needsHand
          ? "challenge-page hand-setup"
          : `game-screen two-card-game challenge-room ${revealed ? "round-result-mode" : ""} ${showHand ? "response-game" : ""}`
      }
    >
      <Header />
      {!showHand && <CardKey />}
      {!revealed && (
        <div className="turn-banner" aria-live="polite">
          <button
            className="text-control room-sound"
            aria-label={sound ? "Mute sound alerts" : "Enable sound alerts"}
            aria-pressed={sound}
            onClick={() => {
              const next = !sound;
              setSound(next);
              setSoundState(next);
              if (next) unlockAudio();
            }}
          >
            {sound ? <Bell size={17} /> : <BellOff size={17} />}
          </button>
          <h1>
            {view.status === "draft"
              ? "You have the deal"
              : view.status === "your_turn"
                ? "Will your card Trump this Sin?"
                : status}
          </h1>
          <span>
            {view.status === "draft"
              ? "Choose one card and a hidden sin."
              : view.status === "your_turn"
                ? `${opponent}’s chosen sin decides the winner.`
                : view.status === "waiting_for_sender"
                  ? `${opponent} is choosing their card and sin.`
                  : daysLeft(view.deadline)}
          </span>
        </div>
      )}
      {revealed ? (
        <RoundResult
          yours={view.card}
          theirs={view.opponent}
          opponent={opponent}
          opponentOwner="friend"
          categories={view.categories}
          result={view.result}
        />
      ) : needsHand ? (
        <section className="challenge-panel">
          <PackPicker
            value={packs}
            onChange={setPacks}
            onDeal={(choices) => act("hand", { packs: choices })}
            disabled={busy}
            dealerAdvantage={view.role === "recipient"}
          />
        </section>
      ) : showHand ? (
        <RoundHand
          key={id + ":" + view.status}
          cards={resultReady ? [view.card] : cards}
          categories={view.categories}
          opponent={view.opponentFront ? { card: view.opponentFront, name: opponent, owner: "friend" } : undefined}
          mode={resultReady ? "reveal" : view.status === "draft" ? "deal" : "respond"}
          busy={busy}
          onPlay={(card, category) => {
            if (resultReady) return void reveal();
            if (view.status === "draft") return void act("lock", { category, card: card.id });
            void act("respond", { card: card.id });
          }}
        >
          {choosing && cancelButton}
        </RoundHand>
      ) : view.card ? (
        <CardHand cards={[view.card]} categories={view.categories} disabled={busy} />
      ) : (
        <section className="challenge-panel">
          <p>
            Your next hand will be dealt when {opponent} locks their challenge.
          </p>
        </section>
      )}
      {!showHand && <div className="bottom-actions primary-actions">
        {view.status === "awaiting_reply" && (
          <button
            disabled={busy || !shareUrl}
            onClick={share}
          >
            <MessageCircle size={18} />
            Share card
          </button>
        )}
        {view.status === "completed" &&
          (rematch ? (
            <Link
              className="button-link"
              href={`/challenges/${rematch.challengeId}`}
            >
              {rematch.from === "you"
                ? "You have the next deal"
                : "Your friend has the next deal"}
              <ArrowRight size={18} />
            </Link>
          ) : (
            <button disabled={busy} onClick={takeDeal}>
              <Crown size={18} />
              Take the deal · Play again
            </button>
          ))}
        {view.role === "recipient" &&
          view.status === "completed" && (
            <button
              className="secondary"
              onClick={() =>
                openWhatsApp(
                  nudgeText(
                    "played",
                    view.yourName,
                    new URL(`/challenges/${id}`, location.origin).toString(),
                  ),
                )
              }
            >
              Tell {opponent}
            </button>
          )}
        {view.role === "sender" && view.status === "accepted" && (
          <button
            onClick={() =>
              openWhatsApp(
                nudgeText(
                  "your_turn",
                  view.yourName,
                  new URL(`/challenges/${id}`, location.origin).toString(),
                ),
              )
            }
          >
            Tell {opponent} it’s their turn
          </button>
        )}
        {["cancelled", "declined", "expired"].includes(view.status) && (
          <Link className="button-link" href="/challenges/new">
            New challenge
          </Link>
        )}
        {!showHand && ["draft", "awaiting_reply", "accepted", "your_turn"].includes(view.status) && cancelButton}
      </div>}
      {shareUrl && view.status === "awaiting_reply" && (
        <div className="share-tools challenge-share-tools">
          <button
            className="text-control"
            onClick={async () =>
              setNotice(
                (await copyText(inviteMessage()))
                  ? "Link copied."
                  : "Could not copy. Use the link below.",
              )
            }
          >
            <Copy size={14} />
            Copy link
          </button>
          {shareFile && (
            <button className="text-control" onClick={async () => {
              setNotice((await copyCardImage(shareFile))
                ? "Card image copied. Paste it into WhatsApp."
                : "Use Download card to attach the image in WhatsApp.");
            }}>
              Copy card image
            </button>
          )}
          <a href={`/api/challenges/${id}/image`} download="toptrumps-challenge.jpg">
            Download card
          </a>
          <a href={shareUrl} onClick={(e) => e.preventDefault()}>
            {shareUrl}
          </a>
        </div>
      )}
      {error && upgrade ? <FriendUpgrade /> : (busy || error || (view.status === "awaiting_reply" && notice)) && (
        <div
          className={"notice challenge-notice " + (error ? "error" : "")}
          role={error ? "alert" : "status"}
        >
          {error || (busy ? "Saving your move…" : notice)}
        </div>
      )}
      {celebrate && (
        <RoundCelebration outcome={celebrate} opponent={opponent} />
      )}
    </main>
  );
}
export function Header() {
  return (
    <header className="friend-header">
      <a className="brand" href="/?home=1">
        <Crown />
        <span>TrumpThatQuote.com</span>
      </a>
      <nav className="header-links">
        <FeedbackLink />
        <Link className="header-link challenge-nav-link" href="/challenges" aria-label="My challenges">
          <span className="challenge-nav-full">My challenges</span><span className="challenge-nav-short">Challenges</span>
        </Link>
        <AccountMenu />
      </nav>
    </header>
  );
}
