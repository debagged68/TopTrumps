'use client';
import { useEffect, useRef, useState } from 'react';
import { Check, Coffee, Copy, KeyRound, Lock, LogOut, X } from 'lucide-react';
import { api } from '../../lib/challenge-client';
import { copyText } from '../../lib/share';
import { buyPersonAccess, fetchAccess } from '../../lib/person-access';
import { trackFunnel } from '../../lib/funnel-events';
import CharityLink from '../components/CharityLink';
import PaymentMethods from '../components/PaymentMethods';
import team from '../../data/team.json';

const featuredNames = ['Boris Johnson', 'Joey Essex', 'Ronald Reagan'];
const featured = featuredNames.flatMap(name => team.filter(person => person.name === name && person.playableCount > 0));

type State = { person: boolean; payments: boolean; username: string | null };

// Account + Person access purchase. Buying needs an account so the purchase is kept for the
// user, not one browser. After Stripe returns we wait for the webhook: coming back to this page
// is not proof of payment, only the server's record is.
export default function PersonAccess() {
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
  const [purchaseIntent, setPurchaseIntent] = useState(false);
  const [showAccount, setShowAccount] = useState(false);
  const offer = useRef<HTMLDivElement>(null);
  const purchaseStep = useRef<HTMLDivElement>(null);
  const offerCounted = useRef(false);
  const checkoutPending = useRef(false);
  const loginEntry = useRef(false);
  const eligible = !!state?.payments && !state.person && !waiting;

  function countOffer() {
    if (offerCounted.current) return;
    offerCounted.current = true;
    trackFunnel('purchaseScreenViews');
    trackFunnel('coffeeOfferViews');
  }

  useEffect(() => {
    if (!eligible || purchaseIntent || !offer.current || offerCounted.current) return;
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || entry.intersectionRatio < 0.5) return;
      countOffer();
      observer.disconnect();
    }, { threshold: 0.5 });
    observer.observe(offer.current);
    return () => observer.disconnect();
  }, [eligible, purchaseIntent]);

  function startPurchase() {
    if (!eligible || purchaseIntent) return;
    countOffer();
    trackFunnel('purchaseButtonClicks');
    setPurchaseIntent(true);
    setShowAccount(true);
    if (!showAccount) setMode('signup');
    setNote('');
    window.requestAnimationFrame(() => purchaseStep.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  }

  function openLogin() {
    setMode('login');
    setShowAccount(true);
    setNote('');
    window.requestAnimationFrame(() => purchaseStep.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const returned = params.get('paid') === 'person';
    if (params.get('account') === 'login') { loginEntry.current = true; setShowAccount(true); setMode('login'); }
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

  useEffect(() => {
    if (loginEntry.current && showAccount && state && !state.username) {
      loginEntry.current = false;
      purchaseStep.current?.scrollIntoView({ block: 'start' });
    }
  }, [showAccount, state]);

  function cancelPurchase() {
    if (busy) return;
    setPurchaseIntent(false); setShowAccount(false); setConsent(false); setNote('');
    window.requestAnimationFrame(() => offer.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
  }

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
    if (!consent || !eligible || !signedIn || checkoutPending.current) return;
    checkoutPending.current = true;
    trackFunnel('checkoutButtonClicks');
    setBusy(true); setNote('');
    try {
      const error = await buyPersonAccess(consent);
      if (error) { setNote(error); setBusy(false); checkoutPending.current = false; }
    } catch {
      setNote('Could not start secure checkout. Please try again.');
      setBusy(false);
      checkoutPending.current = false;
    }
  }

  const signedIn = !!state?.username;
  return (
    <section id="person-access" className="challenge-panel pack person-access-panel">
      <div className="coffee-offer">
        <Coffee className="coffee-emblem" size={38} aria-hidden="true" />
        <h1>{state?.person ? 'Every character unlocked!' : 'Enjoying the game?'}</h1>
        {state?.person ? <p>Pick any character, personalise your Send a Sin cards and enjoy unlimited matchups and friend challenges.</p> : <>
          <h2>Buy me a coffee and unlock every character!</h2>
          <p>Choose your favourite celebrity instead of a random pack.</p>
          <div className="coffee-cast" aria-label="Examples of characters you can unlock">
            {featured.map(person => <div className="coffee-cast-card" key={person.name}>
              <img src={person.portrait} alt={person.name + ' caricature'} loading="eager" />
              <span>{person.name}</span><Lock size={16} aria-label="Locked" />
            </div>)}
          </div>
          <div className="coffee-purchase-action">
            {eligible && !purchaseIntent ? <div ref={offer}><button className="buy-pack coffee-cta" type="button" onClick={startPurchase}><Coffee size={20} aria-hidden="true" /> Buy me a coffee — £3.50</button></div> : <p className="coffee-price">£3.50</p>}
            <p className="coffee-price-detail">One-off payment · No subscription</p>
            <p>Every contribution helps keep the game growing, with fresh quotes, new characters and plenty more laughs. Thanks for your support!</p>
            {!state && <p className="muted" role="status">Checking availability…</p>}
            {state && !state.payments && <p className="muted">Character unlock purchases are not available right now.</p>}
            <PaymentMethods />
            <p className="coffee-secure-note">Secure payment by Stripe.</p>
            {!signedIn && state && !showAccount && <button type="button" className="text-link coffee-login" onClick={openLogin}>Already have an account? Log in</button>}
          </div>
          <ul className="coffee-benefits">
            <li><Check size={17} aria-hidden="true" /> Choose any character from all four packs</li>
            <li><Check size={17} aria-hidden="true" /> Personalise Send a Sin with every portrait</li>
            <li><Check size={17} aria-hidden="true" /> Unlimited friend challenges and Pick Your Rival matchups</li>
          </ul>
          <p className="coffee-free-note">The Donald and all four packs remain free to play.</p>

        </>}
      </div>
      <div className="coffee-purchase-step" ref={purchaseStep}>

      {signedIn && (
        <div className="account-box">
          <p>Signed in as <strong>{state!.username}</strong></p>
          <ul className="access-flags" aria-label="What you can play">
            <li className="yes"><Check size={14} />Pack: YES</li>
            <li className={state!.person ? 'yes' : 'no'}>{state!.person ? <Check size={14} /> : <X size={14} />}All characters: {state!.person ? 'YES' : 'NO'}</li>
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
        <p className="pack-owned"><Check size={16} /> All characters unlocked. Thank you!</p>
      ) : waiting ? (
        <p role="status">Payment received. Confirming with Stripe…</p>
      ) : !state ? null : !signedIn && showAccount ? (
        <form className="account-form" onSubmit={submit}>
          {mode === 'reset'
            ? <p><strong>Reset your password</strong> with the recovery code you saved when you created your account.</p>
            : <p><strong>{mode === 'signup' ? 'Create an account' : 'Log in'}</strong> {purchaseIntent ? 'to keep your £3.50 character unlock and use it on any device.' : 'to access your account and saved purchases.'}</p>}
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
      ) : !eligible || !signedIn || !purchaseIntent ? null : (
        <div className="purchase-consent">
          <h2>Unlock every character — £3.50</h2>
          <p className="muted">One-off payment. Your access follows your account.</p>
          <label className="consent-check">
            <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
            <span>I want access to all characters to start straight away, and I understand I lose my 14-day right to cancel once it starts.</span>
          </label>
          <button className="buy-pack coffee-cta" onClick={buy} disabled={busy || !consent}>{busy ? 'Opening secure checkout…' : 'Pay £3.50 securely'}</button>
          <PaymentMethods />
        </div>
      )}
      {purchaseIntent && !state?.person && !waiting && <button type="button" className="text-link coffee-login" disabled={busy} onClick={cancelPurchase}>Not now</button>}
      {note && <p role="status" className="muted">{note}</p>}
      </div>
      <div className="coffee-charity-resource"><CharityLink /></div>
    </section>
  );
}
