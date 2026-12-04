import type { Metadata } from 'next';
import Link from 'next/link';
import { featuredQuotes, playableQuotes, preferredQuoteSource, quoteArchivePath, quoteGroups, quotePath } from '../../lib/donald-quotes';
import styles from './quotes.module.css';

const title = 'Donald Trump Quotes | Trump That Quote';
const description = `Browse ${playableQuotes.length} playable Donald Trump quotes by topic, with source links and context from the Trump That Quote card game.`;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: quoteArchivePath },
  openGraph: { title, description, type: 'website', url: quoteArchivePath, images: ['/og.jpg'] },
};

export default function QuoteArchive() {
  return (
    <>
      <h1>Donald Trump Quotes</h1>
      <p>The archive contains all {playableQuotes.length} Donald Trump quotes used on the game cards, with source links where available. It contains spoilers for the game.</p>
      <Link href="/" className="button-link">Play Trump That Quote</Link>
      <details className={styles.spoilers}>
        <summary>Show all {playableQuotes.length} quotes</summary>
        <nav className={styles.topics} aria-label="Quote topics">
          {quoteGroups.map(group => <a key={group.id} href={`#${group.id}`}>{group.name}</a>)}
        </nav>
        {quoteGroups.map(group => (
          <section key={group.id} id={group.id} className={styles.group} aria-labelledby={`${group.id}-heading`}>
            <h2 id={`${group.id}-heading`}>{group.name}</h2>
            <ul className={styles.cards}>
              {group.quotes.map(quote => {
                const featured = featuredQuotes.find(detail => detail.cardId === quote.id);
                const source = preferredQuoteSource(quote.sources);
                const contextSource = quote.sources.find(link => link.kind === 'Context source');
                return (
                  <li key={quote.id} id={quote.id} className={styles.card}>
                    {featured && <h3><Link href={quotePath(featured.slug)}>{featured.title}</Link></h3>}
                    <blockquote>{quote.text}</blockquote>
                    {quote.context && <p>{quote.context}</p>}
                    {quote.setting && <p className={styles.setting}>{quote.setting}</p>}
                    <div className={styles.sources}>
                      {source && <a href={source.url}>{source.label}</a>}
                      {!source && !contextSource && <span>No source link in the game catalogue.</span>}
                      {contextSource && <a href={contextSource.url}>Read the context source</a>}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </details>
    </>
  );
}
