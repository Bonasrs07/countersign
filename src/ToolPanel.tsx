import { type FormEvent, useState } from 'react';
import { ask, type Field, type Tool, type ToolResult } from './mcp';
import { Result } from './Result';

type Run = { request: unknown; response: unknown; result: ToolResult };

/** The form comes from the schema the server sends, so a new tool needs no change here. */
export function ToolPanel({ tool, address, onDone }: { tool: Tool; address: string; onDone: () => void }) {
  const [run, setRun] = useState<Run>();
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
  const fields = Object.entries(tool.inputSchema.properties ?? {});

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const args = Object.fromEntries(fields.map(([name, field]) => [name, read(form.get(name), field)]));
    setState('busy');
    try {
      setRun(await ask<ToolResult>(address, 'tools/call', { name: tool.name, arguments: args }));
      setState('idle');
    } catch {
      setState('failed');
    }
    onDone();
  }

  return (
    <section className="panel" aria-label={tool.title}>
      <p>
        <code>{tool.name}</code> {tool.description}
      </p>
      <form onSubmit={submit}>
        {fields.map(([name, field]) => (
          <Input key={name} name={name} field={field} />
        ))}
        <button className="run" disabled={state === 'busy'}>
          {tool.annotations?.readOnlyHint ? 'Call the tool' : 'Ask for it'}
        </button>
      </form>
      <div aria-live="polite">
        {state === 'failed' && <p className="problem">The server did not answer. Try again.</p>}
        {run && state !== 'failed' && <Result {...run} />}
      </div>
    </section>
  );
}

function Input({ name, field }: { name: string; field: Field }) {
  const start = field.default ?? field.examples?.[0] ?? '';
  const label = name.replaceAll('_', ' ');
  if (field.type === 'boolean') {
    return (
      <label className="check">
        <input type="checkbox" name={name} defaultChecked={start === true} />
        <span>
          {label}
          <small>{field.description}</small>
        </span>
      </label>
    );
  }
  return (
    <label className={field.maxLength && field.maxLength > 100 ? 'wide' : undefined}>
      <span>
        {label}
        <small>{field.description}</small>
      </span>
      <input
        name={name}
        type={field.type === 'integer' ? 'number' : 'text'}
        defaultValue={String(start)}
        min={field.minimum}
        max={field.maximum}
        minLength={field.minLength}
        maxLength={field.maxLength}
        required={field.default === undefined}
      />
    </label>
  );
}

const read = (value: FormDataEntryValue | null, { type }: Field) =>
  type === 'boolean' ? value === 'on' : type === 'integer' ? Number(value) : value;
