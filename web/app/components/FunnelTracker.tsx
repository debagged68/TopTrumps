'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { trackFunnel } from '../../lib/funnel-events';

const entryPaths = /^\/(?:$|(?:packs|quotes|videos|play|send-a-sin|c|challenge|challenges)(?:\/|$))/;

export default function FunnelTracker() {
  const path = usePathname();
  const opened = useRef(false);
  const previous = useRef<string | null>(null);

  useEffect(() => {
    if (!opened.current && entryPaths.test(path)) {
      opened.current = true;
      trackFunnel('siteOpens');
    }
    if (previous.current === path) return;
    previous.current = path;
    if (path === '/challenges/new') trackFunnel('friendSelected');
    if (path === '/send-a-sin') trackFunnel('sendSinSelected');
  }, [path]);

  return null;
}
