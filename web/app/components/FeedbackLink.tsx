import Link from 'next/link';
import { ThumbsUp, ThumbsDown } from 'lucide-react';

export default function FeedbackLink() {
  return <Link href="/feedback" className="feedback-link" title="Share your quotes and feedback" aria-label="Share your quotes and feedback">
    <ThumbsUp size={17} aria-hidden="true" /><ThumbsDown size={17} aria-hidden="true" />
  </Link>;
}
