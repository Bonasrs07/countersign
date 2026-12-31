/** The person's side: the key of this desk and the two things it can do. */
import { deskOf } from '../worker/desk';
import type { Slip } from '../worker/shop';

export type Book = { slips: Slip[]; callsLeft: number };

const newKey = () => crypto.randomUUID().replaceAll('-', '');

function savedKey() {
  try {
    const key = localStorage.getItem('countersign-key') ?? newKey();
    localStorage.setItem('countersign-key', key);
    return key;
  } catch {
    return newKey(); // Storage is blocked. The desk then lasts until the page is closed.
  }
}

const key = savedKey();

export const mcpAddress = deskOf(key).then((desk) => `${location.origin}/mcp/${desk}`);

const headers = { Authorization: `Bearer ${key}` };

export async function readBook(): Promise<Book> {
  const answer = await fetch('/api/desk', { headers });
  if (!answer.ok) throw new Error('The order book did not open.');
  return answer.json();
}

export const decide = (id: number, what: 'sign' | 'decline') =>
  fetch(`/api/slips/${id}/${what}`, { method: 'POST', headers });
