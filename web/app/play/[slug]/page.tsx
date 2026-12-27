import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import dataset from '../../../data/game.json';
import { buildQuiz, gamePath, miniGames, miniQuizPath } from '../../../lib/mini-games.mjs';
import Quiz, { type QuizData } from './Quiz';
import MiniGameHeader from '../MiniGameHeader';
import styles from '../mini-games.module.css';

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export function generateStaticParams() { return miniGames.map(({ slug }) => ({ slug })); }
async function getGame({ params }: Props) {
  const { slug } = await params;
  return miniGames.find(game => game.slug === slug) ?? notFound();
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const game = await getGame(props);
  return { title: game.title + ' | Trump That Quote', description: game.description, alternates: { canonical: gamePath(game.slug) },
    openGraph: { title: game.title + ' | Trump That Quote', description: game.description, images: [{ url: game.cover }] } };
}
export default async function Page(props: Props) {
  const game = await getGame(props);
  const quiz = buildQuiz(game, dataset.cards) as QuizData;
  return <main className={styles.shell}><MiniGameHeader back={miniQuizPath}/><Quiz quiz={quiz}/></main>;
}
