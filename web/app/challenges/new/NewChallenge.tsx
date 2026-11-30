"use client";
import MeetTheTeam from "../../components/MeetTheTeam";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight } from "lucide-react";
import {
  api,
  newRequestKey,
  rememberedNickname,
  rememberNickname,
} from "../../../lib/challenge-client";
import PackPicker from "../../components/PackPicker";
import { Header } from "../ChallengeRoom";

function Form() {
  const router = useRouter();
  const back = useSearchParams().get("back");
  const [name, setName] = useState("");
  const [friendName, setFriendName] = useState("");
  const [packs, setPacks] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [key] = useState(newRequestKey); // one key per form, so a double tap cannot create two drafts
  useEffect(() => setName(rememberedNickname()), []);

  async function start(event: React.FormEvent) {
    event.preventDefault();
    if (busy || packs.length !== 2 || !name.trim()) return;
    setBusy(true);
    setError("");
    const r = await api("POST", "/api/challenges/draft", {
      nickname: name,
      friendName,
      packs,
      idempotencyKey: key,
      ...(back ? { parentId: back } : {}),
    });
    if (!r.ok) {
      setError(r.data.error ?? "Could not start a challenge.");
      setBusy(false);
      return;
    }
    rememberNickname(name.trim());
    router.push(`/challenges/${r.data.id}`);
  }

  return (
    <main className="challenge-page">
      <Header />
      <form className="challenge-panel" onSubmit={start}>
        <p className="eyebrow">CHALLENGE A FRIEND</p>
        <h1>{back ? "Challenge back" : "Send a card"}</h1>
        <p>
          Choose your packs and draw two cards. Play one card and a hidden sin.
          Your friend sees the quote and responds whenever they like.
        </p>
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
          Shown to your friend. Up to 24 letters or numbers.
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
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        <PackPicker value={packs} onChange={setPacks} disabled={busy} />
        <button disabled={busy || packs.length !== 2 || !name.trim()}>
          Deal my 2 Cards
          <ArrowRight size={18} />
        </button>
      </form>
      <MeetTheTeam />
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
