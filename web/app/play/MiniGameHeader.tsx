import Link from 'next/link';
import { Crown } from 'lucide-react';
import styles from './mini-games.module.css';

export default function MiniGameHeader({ back = '/?home=1' }: { back?: string }) {
  return <header className={styles.header}><Link href="/?home=1" className={styles.brand}><Crown size={24} aria-hidden="true"/> TrumpThatQuote.com</Link><Link href={back} className={styles.back}>{back === '/play' ? 'All mini games' : 'Main game'}</Link></header>;
}
