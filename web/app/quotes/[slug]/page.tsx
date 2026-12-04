import Link from 'next/link';
import { notFound } from 'next/navigation';
import { featuredQuotes, quoteArchivePath } from '../../../lib/donald-quotes';
import { requireSiteOwner } from '../../../lib/owner-access';
import styles from '../quotes.module.css';

type Props = { params: Promise<{ slug: string }> };
const formatDate = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' });

async function findQuote({ params }: Props) {
  const { slug } = await params;
  return featuredQuotes.find(detail => detail.slug === slug) ?? notFound();
}

export default async function QuotePage(props: Props) {
  await requireSiteOwner();
  const detail = await findQuote(props);
  return (
    <article className={styles.detail}>
      <p><Link href={quoteArchivePath}>All Donald Trump quotes</Link></p>
      <h1>{detail.title}</h1>
      <blockquote className={styles.featuredQuote}>{detail.quote.text}</blockquote>
      <p>Donald Trump · <time dateTime={detail.date}>{formatDate.format(new Date(detail.date))}</time></p>
      <section className={styles.group}>
        <h2>What was the context?</h2>
        <p>{detail.context}</p>
        <p><a href={detail.source.url}>{detail.source.label}</a></p>
      </section>
      <section className={styles.group}>
        <h2>How the game scores this quote</h2>
        <p>{detail.scoreNote} The scores are the game’s satirical ratings.</p>
        <dl className={styles.scores}>
          {detail.quote.scores.map(([sin, score]) => <div key={sin}><dt>{sin}</dt><dd>{score}/100</dd></div>)}
        </dl>
      </section>
      <div className={styles.actions}>
        <Link href="/" className="button-link">Play Trump That Quote</Link>
        {'video' in detail && detail.video && <Link href={detail.video}>Watch Trump vs. a Wind Turbine</Link>}
        <Link href={`${quoteArchivePath}#${detail.quote.id}`}>Find this card in the archive</Link>
      </div>
    </article>
  );
}
