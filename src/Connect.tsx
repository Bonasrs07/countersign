import { useState } from 'react';

export function Connect({ address }: { address: string }) {
  const [copied, setCopied] = useState('');

  async function copy() {
    try {
      await navigator.clipboard.writeText(address);
      setCopied('Copied');
    } catch {
      setCopied('Select the address and copy it by hand.');
    }
  }

  return (
    <section className="connect" aria-label="Connect a real assistant">
      <h2>Connect a real assistant</h2>
      <p>
        Add this address as a remote MCP server in an assistant that supports MCP, then ask it “What is running low, and
        what should we order?”. Its slips land in your order book. The address can ask, but it cannot sign.
      </p>
      <div>
        <code>{address}</code>
        <button onClick={copy}>Copy the address</button>
      </div>
      <p aria-live="polite">{copied}</p>
      <p className="credit">
        Built with AI coding agents. <a href="https://github.com/Bonasrs07/countersign">Read the code on GitHub</a>
      </p>
    </section>
  );
}
