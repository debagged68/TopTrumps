'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';
import { campaignPath, miniQuizPath, newRound, scoreAnswers } from '../../../lib/mini-games.mjs';
import { trackFunnel } from '../../../lib/funnel-events';
import { SITE_URL } from '../../../lib/site';
import styles from '../mini-games.module.css';

type Photo = { label: string; src: string; credit: string } & ({ kind: "illustration" } | { kind?: undefined; source: string; license: string; licenseUrl: string });
type Contender = { name: string; portrait: string };
type Question = { id: string; answer: string; quote: string; photo: Photo; context: string; setting: string; source: string; note: string | null; label: string; pack: string; portrait: string };
type RoundItem = { question: Question; contenders: Contender[] };
type Answer = { question: Question; choice: string; correct: boolean };
export type QuizData = { game: { slug: string; title: string; tagline: string; description: string; cover: string; verdicts: string[] }; questions: Question[]; contenders: Contender[] };

export default function Quiz({ quiz }: { quiz: QuizData }) {
  const { game } = quiz;
  const [round, setRound] = useState<RoundItem[]>([]);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [complete, setComplete] = useState(false);
  const [message, setMessage] = useState('');
  const answerLock = useRef(false);
  const phaseLock = useRef(false);
  const feedback = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const current = round[index];
  const answer = answers[index];
  const score = scoreAnswers(answers);
  const total = round.length || 5;
  const shareUrl = SITE_URL + campaignPath(game.slug);
  const shareText = `I scored ${score}/${total} – ${game.verdicts[score]} – on ${game.title} at Trump That Quote. Can you beat me?`;

  function start() {
    setRound(newRound(quiz) as RoundItem[]);
    setIndex(0); setAnswers([]); setComplete(false); setMessage('');
    answerLock.current = false; phaseLock.current = false;
    trackFunnel('miniGameStarts', game.slug);
  }
  function choose(choice: string) {
    if (!current || answerLock.current || answer || complete) return;
    answerLock.current = true;
    setAnswers(previous => [...previous, { question: current.question, choice, correct: choice === current.question.answer }]);
    requestAnimationFrame(() => feedback.current?.focus({ preventScroll: false }));
  }
  function next() {
    if (!answer || phaseLock.current) return;
    phaseLock.current = true;
    if (index + 1 === total) {
      setComplete(true);
      trackFunnel('miniGameCompletions', game.slug);
    } else {
      setIndex(index + 1);
      answerLock.current = false;
      requestAnimationFrame(() => { phaseLock.current = false; titleRef.current?.focus(); });
    }
  }
  async function copyScore() {
    trackFunnel('miniGameShares', game.slug);
    const text = shareText + ' ' + SITE_URL + campaignPath(game.slug, 'other');
    try {
      if (navigator.share) { await navigator.share({ title: game.title, text: shareText, url: SITE_URL + campaignPath(game.slug, 'other') }); setMessage('Share completed.'); }
      else { await navigator.clipboard.writeText(text); setMessage('Score and challenge link copied.'); }
    } catch (error) {
      if ((error as Error).name !== 'AbortError') setMessage('Use the WhatsApp link or copy the challenge link below.');
    }
  }

  if (!round.length) return <section className={styles.intro}>
    <div className={styles.introVisual}><img src={game.cover} alt="" /></div>
    <h1>{game.title}</h1><p className={styles.tagline}>{game.tagline}</p><p>{game.description}</p>
    <p className={styles.rules}>Five questions. Six possible contenders. One point per correct answer. Free to play.</p>
    <button className={styles.primary} onClick={start}>Play now</button>
    <Link className={styles.secondary} href={miniQuizPath}>Choose another mini game</Link>
  </section>;

  if (complete) return <section className={styles.results}>
    <h1>{game.verdicts[score]}</h1>
    <p className={styles.score} aria-label={`${score} out of ${total} correct`}>{score}<span> / {total}</span></p>
    <p>{game.title} · How many did your friends get right?</p>
    <div className={styles.resultDots} aria-label="Question results">{answers.map((a,i) => <span key={a.question.id} className={a.correct ? styles.correctDot : styles.wrongDot} title={a.correct ? 'Correct' : 'Incorrect'}>{i+1} {a.correct ? '✓' : '×'}</span>)}</div>
    <a href={'https://wa.me/?text=' + encodeURIComponent(shareText + ' ' + shareUrl)} target="_blank" rel="noreferrer" className={styles.primary} onClick={() => trackFunnel('miniGameShares', game.slug)}>Challenge a friend on WhatsApp</a>
    <button className={styles.secondary} onClick={copyScore}>Share or copy my score</button>
    <p role="status" className={styles.status}>{message}</p>
    {message && <a href={shareUrl} className={styles.source}>Challenge link</a>}
    <div className={styles.mainCTA}><h2>Think that’s outrageous?</h2><p>You've barely scratched the surface.</p><Link href="/?home=1" onClick={() => trackFunnel('miniGameMainClicks', game.slug)} className={styles.primary}>Play Trump That Quote</Link></div>
    <div className={styles.resultActions}><button onClick={start} className={styles.secondary}>Play again</button><Link href={miniQuizPath} className={styles.secondary}>More mini games</Link></div>
  </section>;

  const { question, contenders } = current;
  return <section className={styles.quiz}>
    <div className={styles.quizTop}><h1>{game.title}</h1><span>Score {score}/{total}</span></div>
    <div className={styles.progressRow}><span>Question {index + 1} of {total}</span><progress aria-label="Quiz progress" max={total} value={index + (answer ? 1 : 0)}/></div>
    <h2 className={styles.questionTitle} tabIndex={-1} ref={titleRef}>Who said it?</h2>
    <div className={styles.photoQuestion}>
      <figure className={styles.food}><img alt={question.photo.label} src={question.photo.src}/><figcaption>{question.photo.label}</figcaption></figure>
      <blockquote>“{question.quote}”</blockquote>
    </div>
    {!answer && <p className={styles.prompt}>Choose your contender</p>}
    <div className={styles.contenders} aria-label="Possible answers">
      {contenders.map(person => {
        const isCorrect = !!answer && person.name === question.answer;
        const isWrong = !!answer && person.name === answer.choice && !answer.correct;
        return <button type="button" key={person.name} className={styles.contender + (isCorrect ? ' ' + styles.correct : isWrong ? ' ' + styles.wrong : '')} disabled={!!answer} onClick={() => choose(person.name)} aria-label={person.name + (isCorrect ? ', correct answer' : isWrong ? ', incorrect answer' : '')}>
          <img src={person.portrait} alt="" /><span>{person.name}</span>{isCorrect && <b aria-hidden="true">✓</b>}{isWrong && <b aria-hidden="true">×</b>}
        </button>;
      })}
    </div>
    {answer && <div className={styles.reveal} ref={feedback} tabIndex={-1} aria-live="polite">
      <h2 className={answer.correct ? styles.rightText : styles.wrongText}>{answer.correct ? 'Correct!' : 'Not quite!'} {question.answer} said it.</h2>
      <article className={styles.quoteCard}>
        <img src={question.portrait} alt={'Caricature of ' + question.answer} />
        <div><small>{question.pack} · {question.label}</small><h3>{question.answer}</h3><blockquote>“{question.quote}”</blockquote></div>
      </article>
      <p>{question.context}</p><p className={styles.setting}>{question.setting}</p>
      <a className={styles.source} href={question.source} target="_blank" rel="noreferrer">Read the quote source</a>
      {question.note && <p className={styles.setting}>{question.note}</p>}
      <button className={styles.primary} onClick={next}>{index + 1 === total ? 'See my score' : 'Next question'}</button>
    </div>}
    <p className={styles.credits}>{question.photo.kind === "illustration" ? question.photo.credit : <>Photo: <a href={question.photo.source} target="_blank" rel="noreferrer">{question.photo.credit}</a> · <a href={question.photo.licenseUrl} target="_blank" rel="noreferrer">{question.photo.license}</a></>}</p>
  </section>;
}
