'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { LogOut } from 'lucide-react';
import { api } from '../../lib/challenge-client';
import { fetchAccess, type Access } from '../../lib/person-access';

// Header account control on every screen: "Log out" when signed in to an account, otherwise
// a "Log in" link to the account form on the packs page. Logging out ends this browser's session
// only; the account and its purchases are kept.
export default function AccountMenu({ showPlayerStats = false }: { showPlayerStats?: boolean }) {
  const [access, setAccess] = useState<Omit<Access, 'loading'>>();
  const [busy, setBusy] = useState(false);
  useEffect(() => { void fetchAccess().then(setAccess); }, []);
  if (!access) return null;
  const { username, owner } = access;
  if (!username) return <Link className="header-link account-link" href="/packs?account=login#person-access">Log in</Link>;
  async function logOut() {
    setBusy(true);
    await api('POST', '/api/account/logout', {});
    window.location.assign('/');
  }
  return (
    <>
      {showPlayerStats && owner && <><Link className="header-link account-link" href="/player-stats">Player Stats</Link><Link className="header-link account-link" href="/player-stats/feedback">Feedback inbox</Link></>}
      <button type="button" className="account-logout" onClick={logOut} disabled={busy} aria-label={`Log out ${username}`}>
        <LogOut size={15} /><span>{busy ? 'Logging out…' : 'Log out'}</span>
      </button>
    </>
  );
}
