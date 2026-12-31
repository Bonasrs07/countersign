import type { ToolResult } from './mcp';

type Row = Record<string, string | number>;

const MONEY = new Set(['price', 'revenue', 'cost']);
const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

export function Result({ request, response, result }: { request: unknown; response: unknown; result: ToolResult }) {
  const data = result.structuredContent ?? {};
  const rows = Object.values(data).find(Array.isArray) as Row[] | undefined;
  return (
    <div className="result">
      {result.isError ? (
        <p className="problem">{result.content[0]?.text}</p>
      ) : rows ? (
        <Table rows={rows} />
      ) : (
        <p className="next">
          {String(data.next)} <a href="#book">Go to the order book</a>
        </p>
      )}
      <details>
        <summary>See the MCP messages</summary>
        <h3>Sent</h3>
        <pre tabIndex={0}>{JSON.stringify(request, null, 2)}</pre>
        <h3>Received</h3>
        <pre tabIndex={0}>{JSON.stringify(response, null, 2)}</pre>
      </details>
    </div>
  );
}

function Table({ rows }: { rows: Row[] }) {
  if (rows.length === 0) return <p className="next">Nothing found.</p>;
  const columns = Object.keys(rows[0]!);
  const kind = (column: string) => (typeof rows[0]![column] === 'number' ? 'number' : undefined);
  return (
    <div className="scroll" tabIndex={0} role="region" aria-label="Result">
      <table>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column} className={kind(column)}>
                {column.replaceAll('_', ' ')}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              {columns.map((column) => (
                <td key={column} className={kind(column)}>
                  {MONEY.has(column) ? dollars.format(Number(row[column])) : row[column]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
