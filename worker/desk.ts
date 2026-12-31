/**
 * A desk is one visitor's private order book. The page makes up a random key and keeps it.
 * The desk's name is a hash of that key, so it can be shared without giving the key away:
 *
 *   key  -> stays in the page, signs slips
 *   desk -> goes in the MCP address, can only ask
 */
export const DESK = /^[0-9a-f]{32}$/;

export async function deskOf(key: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`countersign:${key}`));
  return [...new Uint8Array(hash).slice(0, 16)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}
