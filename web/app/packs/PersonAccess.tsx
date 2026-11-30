'use client';
import { useEffect, useState } from 'react';
import { Check, LogOut, UserRound, X } from 'lucide-react';
import { api } from '../../lib/challenge-client';
import { buyPersonAccess, fetchAccess } from '../../lib/person-access';

type State = { person: boolean; payments: boolean; username: string | null };

// Account + Person access purchase. Buying needs an account so the purchase is kept for the
// user, not one browser. After Stripe returns we wait for the webhook: coming back to this page
// is not proof of payment, only the server's record is.
export default function PersonAccess() {
  const [state, setState] = useState<State | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [mode, setMode] = useState<'login' | 'signup'>('signup');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const returned = params.get('paid') === 'person';
    if (params.get('cancelled') === 'person') setNote('Payment cancelled. You have not been charged.');
    if (returned || params.has('cancelled')) history.replaceState(null, '', '/packs#person-access');
    let tries = 0, timer = 0;
    const check = async () => {
      const data = await fetchAccess();
      setState(data);
      if (returned && !data.person && ++tries < 20) { setWaiting(true); timer = window.setTimeout(check, 2000); }
      else if (returned && !data.person) { setWaiting(false); setNote('Still waiting for confirmation from Stripe. Refresh this page in a minute.'); }
      else setWaiting(false);
    };
    void check();
    return () => window.clearTimeout(timer);
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true); setNote('');
    const r = await api('POST', mode === 'signup' ? '/api/account/signup' : '/api/account/login', { username, password });
    setBusy(false);
    if (!r.ok) { setNote(r.data.error ?? 'Could not sign in.'); return; }
    setPassword('');
    setState(await fetchAccess());
  }

  async function logOut() {
    setBusy(true);
    await api('POST', '/api/account/logout', {});
    setBusy(false);
    setState(await fetchAccess());
  }

  async function buy() {
    setBusy(true); setNote('');
    const error = await buyPersonAccess();
    if (error) { setNote(error); setBusy(false); }
  }

  const signedIn = !!state?.username;
  return (
    <section id="person-access" className="challenge-panel pack person-access-panel">
      <p className="eyebrow">UPGRADE</p>
      <h2><UserRound size={22} /> Person access</h2>
      <p>Choose your cards by who said them, not only by pack. Pick any two people from any pack, or mix a person with a pack. The two-card rule stays the same.</p>
      <p className="muted">Your friends still pick by pack unless they have Person access too.</p>
      <p className="price">£3.50 <small className="muted">one-off</small></p>

      {signedIn && (
        <div className="account-box">
          <p>Signed in as <strong>{state!.username}</strong></p>
          <ul className="access-flags" aria-label="What you can play">
            <li className="yes"><Check size={14} />Pack: YES</li>
            <li className={state!.person ? 'yes' : 'no'}>{state!.person ? <Check size={14} /> : <X size={14} />}Person: {state!.person ? 'YES' : 'NO'}</li>
          </ul>
          <button type="button" className="secondary" onClick={logOut} disabled={busy}><LogOut size={16} />Log out</button>
        </div>
      )}

      {state?.person ? (
        <p className="pack-owned"><Check size={16} /> You have Person access.</p>
      ) : waiting ? (
        <p role="status">Payment received. Confirming with Stripe…</p>
      ) : !state ? null : !signedIn ? (
        <form className="account-form" onSubmit={submit}>
          <p><strong>{mode === 'signup' ? 'Create an account' : 'Log in'}</strong> so your purchase is kept and works on any device.</p>
          <label htmlFor="acct-user">Username</label>
          <input id="acct-user" value={username} onChange={e => setUsername(e.target.value)} autoComplete="username" maxLength={24} required />
          <label htmlFor="acct-pass">Password</label>
          <input id="acct-pass" type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} maxLength={128} required />
          <button disabled={busy || !username.trim() || !password}>{busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Log in'}</button>
          <button type="button" className="text-link" onClick={() => { setMode(mode === 'signup' ? 'login' : 'signup'); setNote(''); }}>
            {mode === 'signup' ? 'Already have an account? Log in' : 'New here? Create an account'}
          </button>
        </form>
      ) : !state.payments ? (
        <p className="muted">Purchases open soon.</p>
      ) : (
        <button className="buy-pack" onClick={buy} disabled={busy}>{busy ? 'Opening secure checkout…' : 'Buy Person access · £3.50'}</button>
      )}
      {note && <p role="status" className="muted">{note}</p>}
      <p className="muted">Payment is handled securely by Stripe.</p>
    </section>
  );
}
