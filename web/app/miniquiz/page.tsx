import type { Metadata } from 'next';
import Link from 'next/link';
import MiniGameHeader from '../play/MiniGameHeader';
import { featuredGame, gamePath, miniGames, plannedGames, miniQuizPath } from '../../lib/mini-games.mjs';
import styles from '../play/mini-games.module.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Mini Games | Trump That Quote',
  description: 'Free political quote quizzes: match real quotes to their speakers, play the weekly challenge and share your score.',
  alternates: { canonical: miniQuizPath },
};

export default function MiniGames() {
  const featured = featuredGame();
  return <main className={styles.shell}>
    <MiniGameHeader/>
    <section className={styles.hero}>
      <h1>Mini games</h1>
      <p>Real quotes. Outrageous answers. Five questions, six contenders.</p>
    </section>
    <Link href={gamePath(featured.slug)} className={styles.featured}>
      <img src={featured.cover} alt="" />
      <div><small>This week’s challenge</small><h2>{featured.title}</h2><p>{featured.tagline}</p><span className={styles.gold}>Play free</span></div>
    </Link>
    <h2 className={styles.moreHeading}>Pick your challenge</h2>
    <div className={styles.gameGrid}>
      {miniGames.filter(game => game.slug !== featured.slug).map(game => <Link href={gamePath(game.slug)} key={game.slug} className={styles.gameTile}>
        <img src={game.cover} alt="" /><div><h3>{game.title}</h3><p>{game.tagline}</p><span>Play free</span></div>
      </Link>)}
      {plannedGames.map(game => <div className={styles.planned} key={game.slug}><h3>{game.title}</h3><p>Coming soon</p></div>)}
    </div>
    <p className={styles.footer}><Link href="/?home=1">Back to Trump That Quote</Link></p>
  </main>;
}
