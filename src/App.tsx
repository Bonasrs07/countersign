import { useCallback, useEffect, useState } from 'react';
import { Connect } from './Connect';
import { type Book, mcpAddress, readBook } from './desk';
import { ask, type Tool } from './mcp';
import { OrderBook } from './OrderBook';
import { ToolPanel } from './ToolPanel';

export function App() {
  const [address, setAddress] = useState('');
  const [tools, setTools] = useState<Tool[]>([]);
  const [chosen, setChosen] = useState('check_stock');
  const [book, setBook] = useState<Book>();
  const [problem, setProblem] = useState('');

  const refresh = useCallback(
    () => readBook().then(setBook, () => setProblem('The order book did not open. Reload the page to try again.')),
    [],
  );

  useEffect(() => {
    void mcpAddress
      .then(async (found) => {
        setAddress(found);
        setTools((await ask<{ tools: Tool[] }>(found, 'tools/list')).result.tools);
      })
      .catch(() => setProblem('The MCP server did not answer. Reload the page to try again.'));
    void refresh();
    // An assistant connected from outside can leave a slip at any time.
    const timer = setInterval(() => document.visibilityState === 'visible' && void refresh(), 5000);
    return () => clearInterval(timer);
  }, [refresh]);

  const tool = tools.find((one) => one.name === chosen);

  return (
    <main>
      <div className="assistant">
        <p className="demo">Demo. The shop and all its numbers are invented.</p>
        <header>
          <h1>Countersign</h1>
          <p>
            An MCP server for a small stationery shop. An AI assistant can look things up and ask for a purchase. Only a
            person can sign it.
          </p>
        </header>
        {problem && (
          <p className="problem" role="alert">
            {problem}
          </p>
        )}

        <h2>What the assistant can do</h2>
        <p className="hint">Press a tool and be the assistant. No AI key needed.</p>
        <div className="tools" role="group" aria-label="Tools">
          {tools.map(({ name, title, annotations }) => (
            <button key={name} aria-pressed={name === chosen} onClick={() => setChosen(name)}>
              <span>{title}</span>
              <small>{annotations?.readOnlyHint ? 'reads' : 'asks'}</small>
            </button>
          ))}
        </div>
        {tool && <ToolPanel key={tool.name} tool={tool} address={address} onDone={refresh} />}
      </div>
      <OrderBook book={book} refresh={refresh} />
      <Connect address={address} />
    </main>
  );
}
