'use client';

import { useState } from 'react';
import { sources } from '../../lib/attribution.mjs';
import type { attributionStats } from '../../lib/player-stats.mjs';

type Row = Awaited<ReturnType<typeof attributionStats>>[number];
type Counts = Pick<Row, 'siteOpens' | 'players' | 'purchases' | 'miniGameStarts' | 'miniGameCompletions' | 'miniGameShares' | 'miniGameMainClicks'>;

function group(rows: Row[], labelFor: (row: Row) => string) {
  const totals = new Map<string, Counts>();
  for (const row of rows) {
    const label = labelFor(row);
    const count = totals.get(label) ?? { siteOpens: 0, players: 0, purchases: 0, miniGameStarts: 0, miniGameCompletions: 0, miniGameShares: 0, miniGameMainClicks: 0 };
    count.siteOpens += row.siteOpens;
    count.players += row.players;
    count.purchases += row.purchases;
    count.miniGameStarts += row.miniGameStarts;
    count.miniGameCompletions += row.miniGameCompletions;
    count.miniGameShares += row.miniGameShares;
    count.miniGameMainClicks += row.miniGameMainClicks;
    totals.set(label, count);
  }
  return [...totals].sort((a, b) => b[1].siteOpens - a[1].siteOpens || a[0].localeCompare(b[0]));
}

function BreakdownTable({ title, rows }: { title: string; rows: [string, Counts][] }) {
  return (
    <>
      <h3>{title}</h3>
      <div style={{ overflowX: 'auto' }}>
        <table className="stats-breakdown">
          <thead><tr><th scope="col">{title}</th><th scope="col">Opens</th><th scope="col">Players</th><th scope="col">Purchases</th><th scope="col">Quiz starts</th><th scope="col">Quiz finishes</th><th scope="col">Share actions</th><th scope="col">Main-game clicks</th></tr></thead>
          <tbody>
            {rows.map(([label, count]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                <td>{count.siteOpens.toLocaleString('en-GB')}</td>
                <td>{count.players.toLocaleString('en-GB')}</td>
                <td>{count.purchases.toLocaleString('en-GB')}</td>
                <td>{count.miniGameStarts.toLocaleString('en-GB')}</td>
                <td>{count.miniGameCompletions.toLocaleString('en-GB')}</td>
                <td>{count.miniGameShares.toLocaleString('en-GB')}</td>
                <td>{count.miniGameMainClicks.toLocaleString('en-GB')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

const types: Record<string, string> = { guest: 'Guest', 'signed-in': 'Signed in', owner: 'Owner' };

export default function AttributionBreakdown({ rows }: { rows: Row[] }) {
  const [includeOwner, setIncludeOwner] = useState(false);
  const visible = includeOwner ? rows : rows.filter(row => row.type !== 'owner');
  return (
    <section aria-labelledby="traffic-breakdown">
      <h2 id="traffic-breakdown">Traffic and player breakdown</h2>
      <label><input type="checkbox" checked={includeOwner} onChange={event => setIncludeOwner(event.target.checked)} /> Include owner activity</label>
      <p>These tables cover activity recorded since source tracking began. Each player is attributed to the source of their first tracked card play. The funnel totals above include owner activity.</p>
      {visible.length ? (
        <>
          <BreakdownTable title="Source" rows={group(visible, row => sources[row.source as keyof typeof sources] ?? 'Direct / unknown')} />
          <BreakdownTable title="Campaign" rows={group(visible, row => row.campaign || 'Untagged')} />
          <BreakdownTable title="Player type" rows={group(visible, row => types[row.type] ?? 'Guest')} />
        </>
      ) : <p>No traffic breakdown data yet.</p>}
    </section>
  );
}
