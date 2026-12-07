'use client';
import { useEffect, useState } from 'react';
import { api } from './challenge-client';

export type Access = { person: boolean; payments: boolean; username: string | null; owner: boolean; friendLocked: boolean; rivalLocked: boolean; loading: boolean };

// Asks the server who is signed in and what they can play. The UI reflects it; the server enforces it.
export async function fetchAccess(): Promise<Omit<Access, 'loading'>> {
  const r = await api('GET', '/api/account/me');
  return {
    person: !!(r.ok && r.data.access?.person),
    payments: !!(r.ok && r.data.payments),
    username: r.ok ? r.data.account?.username ?? null : null,
    owner: r.ok && r.data.owner === true,
    friendLocked: r.ok && r.data.freeUses?.friendLocked === true,
    rivalLocked: r.ok && r.data.freeUses?.rivalLocked === true,
  };
}

export function usePersonAccess(): Access {
  const [access, setAccess] = useState<Access>({ person: false, payments: false, username: null, owner: false, friendLocked: false, rivalLocked: false, loading: true });
  useEffect(() => {
    let live = true;
    void fetchAccess().then((a) => { if (live) setAccess({ ...a, loading: false }); });
    return () => { live = false; };
  }, []);
  return access;
}

export async function buyPersonAccess(consent: boolean): Promise<string | null> {
  const r = await api('POST', '/api/payments/checkout', { consent });
  if (r.ok && typeof r.data.url === 'string') {
    window.location.assign(r.data.url);
    return null;
  }
  return r.data?.error ?? 'Could not start checkout. Please try again.';
}
