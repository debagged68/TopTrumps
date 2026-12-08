import type { Metadata } from 'next';
import Link from 'next/link';
import { featuredQuotes, playableQuotes, preferredQuoteSource, quoteArchivePath, quoteSpeakers, quotePath } from '../../lib/donald-quotes';
import styles from './quotes.module.css';

const title = 'Donald Trump, Washington Roast, Westminster and Reality TV Quotes | Trump That Quote';
const description = `Browse ${playableQuotes.length} playable quotes by speaker from the Donald, Westminster, Un-Reality TV and The Washington Roast decks, with source links and context.`;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: quoteArchivePath },
  openGraph: { title, description, type: 'website', url: quoteArchivePath, images: ['/og.jpg'] },
};

export default function QuoteArchive() {
  return (
    <>
      <h1>Trump That Quote Archive</h1>
      <p>Browse all {playableQuotes.length} playable quotes from the Donald, Westminster, Un-Reality TV and The Washington Roast decks. The quotes are grouped by speaker and contain game spoilers.</p>
      <Link href="/" className="button-link">Play Trump That Quote</Link>
      <details className={styles.spoilers}>
        <summary>Show all {playableQuotes.length} quotes</summary>
        <nav className={styles.topics} aria-label="Quote speakers">
          {quoteSpeakers.map(speaker => <a key={speaker.id} href={`#${speaker.id}`}>{speaker.name}</a>)}
        </nav>
        {quoteSpeakers.map(speaker => (
          <section key={speaker.id} id={speaker.id} className={styles.group} aria-labelledby={`${speaker.id}-heading`}>
            <h2 id={`${speaker.id}-heading`}>{speaker.name}</h2>
            {speaker.sections.map(section => (
              <div key={section.id}>
                {section.heading && <h3>{section.heading}</h3>}
                <ul className={styles.cards}>
                  {section.quotes.map(quote => {
                    const featured = featuredQuotes.find(detail => detail.cardId === quote.id);
                    const source = preferredQuoteSource(quote.sources);
                    const contextSource = quote.sources.find(link => link.kind === 'Context source');
                    return (
                      <li key={quote.id} id={quote.id} className={styles.card}>
                        {featured && <h4><Link href={quotePath(featured.slug)}>{featured.title}</Link></h4>}
                        {quote.attributionUnverified && <p className={styles.setting}>Attribution unverified</p>}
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
              </div>
            ))}
          </section>
        ))}
      </details>
    </>
  );
}
