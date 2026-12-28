import type { Metadata } from 'next';
import Link from 'next/link';
import { Crown } from 'lucide-react';
import FeedbackForm from './FeedbackForm';
export const metadata: Metadata = { title: 'Share your quotes and feedback | TrumpThatQuote.com', alternates: { canonical: '/feedback' } };

export default function Feedback() {
  return <main className="challenge-page feedback-page">
    <header><Link className="brand" href="/?home=1"><Crown aria-hidden="true"/><span>TrumpThatQuote.com</span></Link><Link className="header-link" href="/">Back to game</Link></header>
    <section className="feedback-content">
      <img className="feedback-portrait" src="/mini-games/donald-feedback.webp" alt="A crowned Donald listening eagerly with an ear trumpet" width={720} height={480}/>
      <h1>Share your quotes and feedback</h1>
      <p>Found a brilliant quote? Got a new idea? Love it or loathe it, I’m all ears.</p>
      <FeedbackForm />
    </section>
  </main>;
}
