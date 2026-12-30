import { useEffect, useState } from 'react';
import { highlight } from './highlight';
import type { CodeLang } from './highlight';

type Tokens = Awaited<ReturnType<typeof highlight>>;

/** A code block: plain text first, highlighted when Shiki is loaded */
export const Code = (props: { children: string; lang?: CodeLang }) => {
  const { lang = 'tsx' } = props;
  const code = props.children.trim();
  const [tokens, setTokens] = useState<Tokens | null>(null);

  useEffect(() => {
    let active = true;
    highlight(code, lang)
      .then((result) => {
        if (active) {
          setTokens(result);
        }
      })
      .catch(() => {
        // Plain text remains readable if the highlighting chunks are unavailable.
      });

    return () => {
      active = false;
    };
  }, [code, lang]);

  return (
    <pre className="code">
      <code>
        {tokens
          ? tokens.map((line, lineIndex) => (
              <span key={lineIndex} className="line">
                {line.map((token, tokenIndex) => (
                  <span key={tokenIndex} style={token.htmlStyle as React.CSSProperties}>
                    {token.content}
                  </span>
                ))}
                {lineIndex < tokens.length - 1 && '\n'}
              </span>
            ))
          : code}
      </code>
    </pre>
  );
};

export interface ExampleProps {
  id: string;
  title: string;
  /** What the example shows */
  description: React.ReactNode;
  tags: string[];
  code: string;
  /** CSS of the example, shown after the code */
  css: string;
  children: React.ReactNode;
}

/** A demo card: title, description, live preview and the source */
export const Example = (props: ExampleProps) => {
  const [expanded, setExpanded] = useState(false);

  return (
    <section className="example" id={props.id}>
      <header className="example-header">
        <h3>
          <a href={`#${props.id}`}>{props.title}</a>
        </h3>
        <ul className="tags">
          {props.tags.map((tag) => (
            <li key={tag}>{tag}</li>
          ))}
        </ul>
      </header>
      <p className="example-description">{props.description}</p>
      <div className="preview">{props.children}</div>
      <details className="source" onToggle={(ev) => setExpanded(ev.currentTarget.open)}>
        <summary>Source</summary>
        {expanded && (
          <>
            <Code>{props.code.replace("from '../../src'", "from 'react-use-scroll-block'")}</Code>
            <Code lang="css">{props.css}</Code>
          </>
        )}
      </details>
    </section>
  );
};

export interface ApiRow {
  name: string;
  type?: string;
  defaultValue?: string;
  description: React.ReactNode;
}

export const ApiTable = (props: { rows: ApiRow[] }) => (
  <div className="table-scroll">
    <table>
      <thead>
        <tr>
          <th>Name</th>
          <th>Type</th>
          <th>Default</th>
          <th>Description</th>
        </tr>
      </thead>
      <tbody>
        {props.rows.map((row) => (
          <tr key={row.name}>
            <td>
              <code>{row.name}</code>
            </td>
            <td>{row.type && <code>{row.type}</code>}</td>
            <td>{row.defaultValue ? <code>{row.defaultValue}</code> : '—'}</td>
            <td>{row.description}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
