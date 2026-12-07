'use client';
import { useEffect, useRef, useState } from 'react';
import { Check, Copy, KeyRound, LogOut, UserRound, X } from 'lucide-react';
import { api } from '../../lib/challenge-client';
import { copyText } from '../../lib/share';
import { buyPersonAccess, fetchAccess } from '../../lib/person-access';
import { trackFunnel } from '../../lib/funnel-events';
import CharityLink from '../components/CharityLink';
import PaymentMethods from '../components/PaymentMethods';

type State = { person: boolean; payments: boolean; username: string | null };

// Account + Person access purchase. Buying needs an account so the purchase is kept for the
// user, not one browser. After Stripe returns we wait for the webhook: coming back to this page
// is not proof of payment, only the server's record is.
export default function PersonAccess() {
  const offer = useRef<HTMLDivElement>(null);
  const offerCounted = useRef(false);
  useEffect(() => {
    if (!offer.current || offerCounted.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || offerCounted.current) return;
      offerCounted.current = true;
      trackFunnel('purchaseScreenViews');
      observer.disconnect();
    });
    observer.observe(offer.current);
    return () => observer.disconnect();
  }, []);

  const [state, setState] = useState<State | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>('signup');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [consent, setConsent] = useState(false);
  const [code, setCode] = useState('');
  const [shownCode, setShownCode] = useState('');
  const [makingCode, setMakingCode] = useState(false);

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
    const r = mode === 'reset'
      ? await api('POST', '/api/account/reset', { username, recoveryCode: code, newPassword: password })
      : await api('POST', mode === 'signup' ? '/api/account/signup' : '/api/account/login', { username, password });
    setBusy(false);
    if (!r.ok) { setNote(r.data.error ?? 'Could not sign in.'); return; }
    setPassword(''); setCode('');
    if (r.data.recoveryCode) setShownCode(r.data.recoveryCode);
    if (mode === 'reset') setNote('Password changed. You are signed in.');
    setState(await fetchAccess());
  }

  async function makeCode(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true); setNote('');
    const r = await api('POST', '/api/account/recovery-code', { password });
    setBusy(false);
    if (!r.ok) { setNote(r.data.error ?? 'Could not make a new code.'); return; }
    setPassword(''); setMakingCode(false); setShownCode(r.data.recoveryCode);
  }

  async function logOut() {
    setBusy(true);
    await api('POST', '/api/account/logout', {});
    setBusy(false);
    setState(await fetchAccess());
  }

  async function buy() {
    setBusy(true); setNote('');
    const error = await buyPersonAccess(consent);
    if (error) { setNote(error); setBusy(false); }
  }

  const signedIn = !!state?.username;
  return (
    <section id="person-access" className="challenge-panel pack person-access-panel">
      <p className="eyebrow">UPGRADE</p>
      <h2><UserRound size={22} /> Person access</h2>
      <p>Choose your cards by who said them, not only by pack. Pick any two people from any pack, or mix a person with a pack. The two-card rule stays the same.</p>
      <p className="muted">Person access unlocks every Send a Sin portrait and unlimited friend challenges and Pick Your Rival matchups. Each player gets one free friend challenge and one free rival matchup.</p>
      <div className="person-price-row" ref={offer}>
        <div>
          <p className="price">£3.50 <small className="muted">one-off</small></p>
          <PaymentMethods />
        </div>
        <CharityLink />
      </div>

      {signedIn && (
        <div className="account-box">
          <p>Signed in as <strong>{state!.username}</strong></p>
          <ul className="access-flags" aria-label="What you can play">
            <li className="yes"><Check size={14} />Pack: YES</li>
            <li className={state!.person ? 'yes' : 'no'}>{state!.person ? <Check size={14} /> : <X size={14} />}Person: {state!.person ? 'YES' : 'NO'}</li>
          </ul>
          <div className="account-actions">
            <button type="button" className="secondary" onClick={logOut} disabled={busy}><LogOut size={16} />Log out</button>
            {!shownCode && <button type="button" className="text-link" onClick={() => { setMakingCode(!makingCode); setNote(''); }}>New recovery code</button>}
          </div>
          {makingCode && (
            <form className="account-form" onSubmit={makeCode}>
              <label htmlFor="code-pass">Confirm your password</label>
              <input id="code-pass" type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" maxLength={128} required />
              <button disabled={busy || !password}>Make a new recovery code</button>
            </form>
          )}
        </div>
      )}

      {shownCode && (
        <div className="recovery-code" role="status">
          <p><KeyRound size={16} /> <strong>Your recovery code</strong></p>
          <code>{shownCode}</code>
          <p>Save this somewhere safe. It is the only way to reset your password, and it will not be shown again. Any older code no longer works.</p>
          <div className="account-actions">
            <button type="button" className="secondary" onClick={async () => setNote((await copyText(shownCode)) ? 'Recovery code copied.' : 'Select the code and copy it.')}><Copy size={16} />Copy</button>
            <button type="button" onClick={() => setShownCode('')}>I’ve saved it</button>
          </div>
        </div>
      )}

      {state?.person ? (
        <p className="pack-owned"><Check size={16} /> You have Person access.</p>
      ) : waiting ? (
        <p role="status">Payment received. Confirming with Stripe…</p>
      ) : !state ? null : !signedIn ? (
        <form className="account-form" onSubmit={submit}>
          {mode === 'reset'
            ? <p><strong>Reset your password</strong> with the recovery code you saved when you created your account.</p>
            : <p><strong>{mode === 'signup' ? 'Create an account' : 'Log in'}</strong> so your purchase is kept and works on any device.</p>}
          <label htmlFor="acct-user">Username</label>
          <input id="acct-user" value={username} onChange={e => setUsername(e.target.value)} autoComplete="username" maxLength={24} required />
          {mode === 'reset' && <>
            <label htmlFor="acct-code">Recovery code</label>
            <input id="acct-code" value={code} onChange={e => setCode(e.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={40} placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" required />
          </>}
          <label htmlFor="acct-pass">{mode === 'reset' ? 'New password' : 'Password'}</label>
          <input id="acct-pass" type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} maxLength={128} required />
          <button disabled={busy || !username.trim() || !password || (mode === 'reset' && !code.trim())}>{busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : mode === 'login' ? 'Log in' : 'Reset password'}</button>
          <button type="button" className="text-link" onClick={() => { setMode(mode === 'signup' ? 'login' : 'signup'); setNote(''); }}>
            {mode === 'signup' ? 'Already have an account? Log in' : 'New here? Create an account'}
          </button>
          {mode === 'login' && <button type="button" className="text-link" onClick={() => { setMode('reset'); setNote(''); }}>Forgotten password?</button>}
          {mode === 'reset' && <button type="button" className="text-link" onClick={() => { setMode('login'); setNote(''); }}>Back to log in</button>}
        </form>
      ) : !state.payments ? (
        <p className="muted">Purchases open soon.</p>
      ) : (
        <div className="purchase-consent">
          <label className="consent-check">
            <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
            <span>I want Person access to start straight away, and I understand I lose my 14-day right to cancel once it starts.</span>
          </label>
          <button className="buy-pack" onClick={buy} disabled={busy || !consent}>{busy ? 'Opening secure checkout…' : 'Buy Person access · £3.50'}</button>
          <PaymentMethods />
        </div>
      )}
      {note && <p role="status" className="muted">{note}</p>}
      <p className="muted">Payment is handled securely by Stripe.</p>
    </section>
  );
}
