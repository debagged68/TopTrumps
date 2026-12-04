'use client';

import { useState } from 'react';
import styles from './videos.module.css';

export default function CopyVideoActions({
  url, post, file, filename,
}: { url: string; post: string; file: string; filename: string }) {
  const [feedback, setFeedback] = useState('');
  const [fallback, setFallback] = useState('');

  async function copy(value: string, success: string) {
    try {
      await navigator.clipboard.writeText(value);
      setFallback('');
      setFeedback(success);
    } catch {
      setFallback(value);
      setFeedback('Select the text below to copy it.');
    }
  }

  return (
    <>
      <div className={styles.actions}>
        <button type="button" onClick={() => copy(url, 'Video link copied.')}>Copy link</button>
        <button type="button" onClick={() => copy(`${post}\n\n${url}`, 'Post text and link copied.')}>Copy post text</button>
        <a className="button-link secondary" href={file} download={filename}>Download MP4</a>
      </div>
      {feedback && <p role="status">{feedback}</p>}
      {fallback && <textarea className={styles.fallback} aria-label="Text to copy" readOnly rows={4} value={fallback} onFocus={event => event.currentTarget.select()} />}
    </>
  );
}
