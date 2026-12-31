import { useState } from 'react';
import type { Slip } from '../worker/shop';
import { type Book, decide } from './desk';

export function OrderBook({ book, refresh }: { book: Book | undefined; refresh: () => Promise<void> }) {
  const waiting = book?.slips.filter((slip) => slip.status === 'waiting').length ?? 0;
  return (
    <section className="book" id="book" aria-label="Order book" tabIndex={-1}>
      <h2>What only you can do</h2>
      <p className="hint" aria-live="polite">
        {waiting === 0
          ? 'No slip is waiting for a signature.'
          : `${waiting} ${waiting === 1 ? 'slip is' : 'slips are'} waiting for your signature.`}
      </p>
      {book?.slips.length === 0 && (
        <div className="slip blank">
          <p>The order book is empty. Use “Ask for a purchase” and the slip lands here.</p>
        </div>
      )}
      {book?.slips.map((slip) => (
        <SlipCard key={slip.id} slip={slip} refresh={refresh} />
      ))}
      {book && (
        <p className="left">{book.callsLeft.toLocaleString('en-US')} tool calls left today, shared by all visitors.</p>
      )}
    </section>
  );
}

function SlipCard({ slip, refresh }: { slip: Slip; refresh: () => Promise<void> }) {
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  async function choose(what: 'sign' | 'decline') {
    setBusy(true);
    const answer = await decide(slip.id, what).catch(() => undefined);
    setProblem(!answer ? 'No connection. Try again.' : answer.ok ? '' : 'This slip was already decided.');
    await refresh();
    setBusy(false);
  }

  return (
    <article className={`slip ${slip.status}`}>
      <h3>
        Purchase slip <span>No. {slip.id}</span>
      </h3>
      <p className="what">
        <strong>{slip.units}</strong> {slip.item}
      </p>
      <dl>
        <dt>Cost</dt>
        <dd>${slip.cost.toFixed(2)}</dd>
        <dt>Reason given</dt>
        <dd>{slip.reason}</dd>
      </dl>
      {slip.status === 'waiting' && (
        <div className="choice">
          <button className="sign" disabled={busy} onClick={() => choose('sign')}>
            Sign the order
          </button>
          <button disabled={busy} onClick={() => choose('decline')}>
            Decline
          </button>
        </div>
      )}
      {slip.status === 'signed' && (
        <p className="signature">
          <svg viewBox="0 0 150 44" aria-hidden="true">
            <path
              pathLength="1"
              d="M6 31C14 6 27 2 25 14 23 27 12 37 12 30c0-8 17-12 22-6 3 5-4 10-3 4 2-9 11-9 12-3 0 5 5 5 9-2 3-6 7-5 6 1-1 5 5 5 9-3 3-5 8-4 6 2-2 7 6 5 12-4 6-10 12-18 11-9-1 10-13 24-9 19 6-7 15-9 23-8 9 1 20-1 28-4"
            />
          </svg>
          Signed by a person
        </p>
      )}
      {slip.status === 'declined' && <p className="signature">Declined by a person</p>}
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </article>
  );
}
