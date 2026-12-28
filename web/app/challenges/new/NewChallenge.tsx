"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { usePersonAccess } from "../../../lib/person-access";
import { useRouter, useSearchParams } from "next/navigation";
import {
  api,
  newRequestKey,
  rememberedNickname,
  rememberNickname,
} from "../../../lib/challenge-client";
import PackPicker from "../../components/PackPicker";
import { Header } from "../ChallengeRoom";
import FriendUpgrade from "../FriendUpgrade";

function Form() {
  const router = useRouter();
  const back = useSearchParams().get("back");
  const [name, setName] = useState("");
  const [friendName, setFriendName] = useState("");
  const [selectingCards, setSelectingCards] = useState(false);
  const [packs, setPacks] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const access = usePersonAccess();
  const [used, setUsed] = useState(false);
  const locked = !access.person && (access.friendLocked || used);
  const [key] = useState(newRequestKey); // one key per form, so a double tap cannot create two drafts
  useEffect(() => setName(rememberedNickname()), []);

  const pending = useRef(false);

  async function start(choices: string[]) {
    if (pending.current || !name.trim()) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const r = await api("POST", "/api/challenges/draft", {
        nickname: name,
        friendName,
        packs: choices,
        idempotencyKey: key,
        ...(back ? { parentId: back } : {}),
      });
      if (r.ok) {
        rememberNickname(name.trim());
        router.push(`/challenges/${r.data.id}`);
        return;
      }
      if (r.data.code === "free_used") setUsed(true);
      setError(r.data.error ?? "Could not start a challenge.");
    } catch {
      setError("Connection lost. Try dealing your cards again.");
    }
    pending.current = false;
    setBusy(false);
  }

  return (
    <main className="challenge-page new-challenge-page">
      <Header />
      <form className="challenge-panel" onSubmit={(event) => { event.preventDefault(); if (!locked && name.trim()) { setSelectingCards(true); window.scrollTo(0, 0); } }}>
        <p className="eyebrow">CHALLENGE A FRIEND</p>
        <h1>{selectingCards ? "Choose your cards" : back ? "Challenge back" : "Send a card"}</h1>
        {!selectingCards && <>
        <p>
          Choose your packs and draw two cards. Play one card and a hidden sin.
          Your friend sees the quote and responds whenever they like.
        </p>
        {locked ? <FriendUpgrade /> : !access.loading && !access.person && (
          <p>Your first friend challenge is free.</p>
        )}
        <label htmlFor="nick">Your nickname</label>
        <input
          id="nick"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={24}
          autoComplete="nickname"
          required
          aria-describedby="nick-help"
        />
        <small id="nick-help" className="muted">
          Enter your nickname first, then choose your cards. Your friend will see this name.
        </small>
        <label htmlFor="friend-name">Friend’s name (optional)</label>
        <input
          id="friend-name"
          value={friendName}
          onChange={(e) => setFriendName(e.target.value)}
          maxLength={24}
          placeholder="e.g. Alex"
          aria-describedby="friend-name-help"
        />
        <small id="friend-name-help" className="muted">
          A private label for My challenges. You choose the recipient when
          sharing.
        </small>
        {!locked && <button type="submit" className="challenge-next-step" disabled={access.loading || !name.trim()}>Choose my cards</button>}
        </>}
        {error && !locked && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        {selectingCards && (locked ? <FriendUpgrade /> : <>
          <button type="button" className="text-control" disabled={busy} onClick={() => { setSelectingCards(false); setPacks([]); }}>Edit names</button>
          <PackPicker value={packs} onChange={setPacks} onDeal={start} disabled={busy || access.loading || !name.trim()} />
        </>)}
        {busy && <p role="status">Dealing…</p>}
      </form>
    </main>
  );
}

export default function NewChallenge() {
  return (
    <Suspense>
      <Form />
    </Suspense>
  );
}
