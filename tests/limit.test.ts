import { expect, test } from 'vitest';
import { CALLS_PER_DAY, callsLeft, takeCall } from '../worker/limit';
import { db, newDesk } from './help';

test('fifty calls at the same time, ten places: ten go through and the rest write nothing', async () => {
  const taken = await Promise.all(Array.from({ length: 50 }, () => takeCall(db, 10)));
  expect(taken.filter(Boolean)).toHaveLength(10);
  expect(await db.prepare('SELECT calls FROM usage').first('calls')).toBe(10);
  expect(await callsLeft(db, 10)).toBe(0);
});

test('the assistant is told when the day is used up, and the person can still sign', async () => {
  const { ai, book, decide } = await newDesk();
  await ai.callTool({ name: 'request_purchase', arguments: { item_id: 'INK-01', units: 10, reason: 'Running low' } });
  await db.prepare('UPDATE usage SET calls = ?').bind(CALLS_PER_DAY).run();

  const refused = await ai.callTool({ name: 'check_stock', arguments: {} });
  expect(refused).toMatchObject({ isError: true, content: [{ text: expect.stringContaining('used all its calls') }] });
  const { slips, callsLeft: left } = await book();
  expect(left).toBe(0);
  expect((await decide(slips[0]!.id, 'sign')).status).toBe(200);
});
