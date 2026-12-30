import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Dialogs } from './examples/Dialogs';
import { Horizontal } from './examples/Horizontal';
import { NestedLists } from './examples/NestedLists';
import { PortalExample } from './examples/PortalLists';
import { ApiTable, Code, Example } from './ui';
import type { ApiRow } from './ui';
import './styles.css';

const SECTIONS = [
  { id: 'start', title: 'Getting started' },
  { id: 'examples', title: 'Examples' },
  { id: 'how', title: 'How it works' },
  { id: 'api', title: 'API' },
  { id: 'styling', title: 'Styling' },
  { id: 'support', title: 'Browser support' },
  { id: 'limitations', title: 'Limitations' },
];

const USAGE = `
import { useScrollBlock } from 'react-use-scroll-block';

type PanelProps = { open: boolean; children: React.ReactNode };

export const Panel = ({ open, children }: PanelProps) => {
  const scrollProps = useScrollBlock();

  if (!open) {
    return null;
  }

  return (
    <section {...scrollProps} style={{ maxHeight: '60vh', overflow: 'auto' }}>
      {children}
    </section>
  );
};
`;

const OPTIONS: ApiRow[] = [
  {
    name: 'enabled',
    type: 'boolean',
    defaultValue: 'true',
    description: 'Set to false to release this panel’s lock.',
  },
  {
    name: 'hideScrollBar',
    type: 'boolean',
    defaultValue: 'false',
    description: 'Hide the page scrollbar and block keyboard scrolling on the page.',
  },
  {
    name: 'onWheelCapture',
    type: 'React.WheelEventHandler',
    description: 'Receive wheel and trackpad events during capture.',
  },
  {
    name: 'onTouchMoveCapture',
    type: 'React.TouchEventHandler',
    description: 'Receive touch movement events during capture.',
  },
];

const RESULT: ApiRow[] = [
  {
    name: 'ref',
    type: 'React.RefCallback<Element>',
    description: 'Starts the lock when the panel mounts and releases it when it unmounts.',
  },
  {
    name: 'onWheelCapture',
    type: 'React.WheelEventHandler',
    description: 'Handles mouse wheel and trackpad input.',
  },
  {
    name: 'onTouchMoveCapture',
    type: 'React.TouchEventHandler',
    description: 'Handles touch movement.',
  },
];

const source = import.meta.glob<string>('./examples/*.{tsx,css}', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const getSource = (name: string) => ({
  code: source[`./examples/${name}.tsx`]!,
  css: source[`./examples/${name}.css`]!,
});

const EXAMPLES = [
  {
    id: 'portals',
    title: 'React portals',
    tags: ['wheel', 'touch', 'createPortal'],
    description:
      'With Scroll lock on, only Inside and Portal scroll. Try both lists with the lock on and off. The label below shows which callback ran last.',
    Component: PortalExample,
    ...getSource('PortalLists'),
  },
  {
    id: 'nested',
    title: 'Nested scroll areas',
    tags: ['scroll chaining', 'boundaries'],
    description:
      'Scroll past the last chapter to reach the appendix. With the lock on, scrolling stops at the end of the handbook.',
    Component: NestedLists,
    ...getSource('NestedLists'),
  },
  {
    id: 'horizontal',
    title: 'Horizontal scrolling',
    tags: ['trackpad', 'RTL'],
    description:
      'With the lock on, swipe across the colors. The palette moves sideways while the page stays still. Try “Right to left” too.',
    Component: Horizontal,
    ...getSource('Horizontal'),
  },
];

const Examples = () => {
  const [active, setActive] = useState<string>();
  const [hideScrollBar, setHideScrollBar] = useState(false);
  const hasActiveExample = active !== undefined;

  useEffect(() => {
    if (!hasActiveExample) {
      return;
    }

    const release = () => setActive(undefined);
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && !document.querySelector('dialog[open]')) {
        release();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('hashchange', release);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('hashchange', release);
    };
  }, [hasActiveExample]);

  return (
    <section id="examples">
      <h2>Examples</h2>
      <p>
        Compare scrolling with <em>Scroll lock</em> on and off. Press <em>Esc</em> or tap{' '}
        <em>Unlock</em> to release the lock. Open <em>Source</em> for the React code and CSS.
      </p>
      <div className="examples">
        {EXAMPLES.map(({ id, Component, ...example }) => {
          const enabled = active === id;

          return (
            <Example key={id} id={id} {...example}>
              <div className="toolbar">
                <button
                  type="button"
                  className="toggle"
                  aria-pressed={enabled}
                  onClick={(ev) => {
                    if (!enabled) {
                      ev.currentTarget.closest('.preview')?.scrollIntoView({ block: 'nearest' });
                    }
                    setActive(enabled ? undefined : id);
                  }}
                >
                  <span aria-hidden="true" /> Scroll lock
                </button>
                <code>{`useScrollBlock({ enabled: ${enabled}, hideScrollBar: ${hideScrollBar} })`}</code>
              </div>
              <Component enabled={enabled} hideScrollBar={hideScrollBar} />
            </Example>
          );
        })}
        <Example
          id="dialogs"
          title="Stacked dialogs"
          description="Scroll down in Library, then open Collection. Close it to resume scrolling Library where you left off."
          tags={['dialog', 'multiple locks']}
          {...getSource('Dialogs')}
        >
          <Dialogs />
        </Example>
      </div>
      {hasActiveExample && (
        <div className="unlock">
          <span role="status">Page scroll locked</span>
          <label className="switch">
            <input
              type="checkbox"
              checked={hideScrollBar}
              onChange={(ev) => setHideScrollBar(ev.target.checked)}
            />
            Hide page scrollbar
          </label>
          <button type="button" onClick={() => setActive(undefined)}>
            Unlock <kbd>Esc</kbd>
          </button>
        </div>
      )}
    </section>
  );
};

const Page = () => (
  <>
    <header className="hero">
      <p className="eyebrow">react-use-scroll-block</p>
      <h1>useScrollBlock</h1>
      <p className="lead">
        Scroll a dialog or drawer without moving the page behind it. The hook handles wheel,
        trackpad and touch gestures, including those inside React portals.
      </p>
      <p className="badge">React 18 &amp; 19 · TypeScript · ESM &amp; CommonJS</p>
      <nav className="toc" aria-label="Contents">
        {SECTIONS.map(({ id, title }) => (
          <a key={id} href={`#${id}`}>
            {title}
          </a>
        ))}
      </nav>
    </header>
    <main>
      <section id="start">
        <h2>Getting started</h2>
        <Code lang="bash">npm install react-use-scroll-block</Code>
        <p>
          Call the hook before any early return. Spread its props on the panel. The page can scroll
          again as soon as the panel unmounts.
        </p>
        <Code>{USAGE}</Code>
      </section>

      <Examples />

      <section id="how">
        <h2>How it works</h2>
        <ol className="steps">
          <li>When the panel opens, the hook listens for wheel and touch events.</li>
          <li>
            When a list reaches either end, the panel can keep scrolling. Scrolling stops at the
            panel’s edge.
          </li>
          <li>When the last panel closes, the page scrolls as usual.</li>
        </ol>
        <div className="compare">
          <div>
            <h3>A menu inside a drawer</h3>
            <p>
              One hook covers both. React sends the menu’s events through the drawer even when you
              render the menu with <code>createPortal</code>.
            </p>
          </div>
          <div>
            <h3>A dialog on top of a drawer</h3>
            <p>
              Give each panel its own hook. The last one you enable takes priority. Closing it
              restores the previous lock.
            </p>
          </div>
        </div>
        <Code>{`const parent = useScrollBlock({ enabled: open && !childOpen });
const child = useScrollBlock({ enabled: childOpen });`}</Code>
      </section>

      <section id="api">
        <h2>API</h2>
        <h3>
          <code>useScrollBlock(options?)</code>
        </h3>
        <p>
          If you hide the panel with CSS or <code>hidden</code>, it stays mounted. Pass its open
          state to <code>enabled</code> to release the lock while it’s hidden. The options type is{' '}
          <code>UseScrollBlockOptions</code>.
        </p>
        <ApiTable rows={OPTIONS} />
        <h3>
          <code>ScrollBlockProps</code>
        </h3>
        <p>
          Attach the ref and both handlers to the same DOM element. Their references stay stable
          when your options change. If you already have a ref, combine both refs as shown in the{' '}
          <a href="#dialogs">dialog example</a>.
        </p>
        <ApiTable rows={RESULT} />
        <h3>Using your own handlers</h3>
        <p>
          Pass either callback or both to the hook. Setting the same props after{' '}
          <code>{'{...scrollProps}'}</code> on the element would overwrite the hook’s handlers.
        </p>
        <Code>{`const scrollProps = useScrollBlock({
  enabled: open,
  onWheelCapture: handleWheel,
  onTouchMoveCapture: handleTouchMove,
});

return <section {...scrollProps}>{children}</section>;`}</Code>
        <p>
          The hook checks the scroll lock first, then calls your handler with the same React event.
          Your handlers still run when <code>enabled</code> is <code>false</code>. Try it in the{' '}
          <a href="#portals">React portals example</a>.
        </p>
      </section>

      <section id="styling">
        <h2>Styling</h2>
        <p>Limit the panel’s height so long content can scroll.</p>
        <Code lang="css">{`.panel {
  max-height: 60vh;
  overflow-y: auto;
}`}</Code>
        <p>
          The page scrollbar stays visible by default. If you hide it, the hook uses{' '}
          <code>scrollbar-gutter: stable</code> to reserve its width when needed.
        </p>
        <p>
          Once the last panel stops hiding the scrollbar, the hook restores the original inline
          styles it changed. Edits to those properties during the lock are lost.
        </p>
      </section>

      <section id="support">
        <h2>Browser support</h2>
        <p>We test wheel scrolling in Chromium, Firefox and WebKit, and swipes in Chromium.</p>
        <p>Server rendering is supported. The hook only listens for events in the browser.</p>
      </section>

      <section id="limitations">
        <h2>Limitations</h2>
        <ul className="notes">
          <li>
            Keyboard scrolling and scrollbar dragging work unless you hide the page scrollbar. Focus
            changes and scripts can still move the page.
          </li>
          <li>
            Hiding the scrollbar can shift content in browsers without <code>scrollbar-gutter</code>{' '}
            support. For full-width fixed panels, use <code>inset-inline: 0</code> to avoid width
            changes with <code>100vw</code>.
          </li>
          <li>Pinch zoom and Ctrl + wheel still work.</li>
          <li>
            Enable the lock before a swipe starts. Otherwise, the first movement may be blocked or
            the browser may keep scrolling.
          </li>
          <li>
            Let events reach the panel during capture. If a parent needs{' '}
            <code>stopPropagation()</code>, call it during bubbling.
          </li>
          <li>Iframes and closed shadow roots need separate handling.</li>
        </ul>
      </section>
    </main>
    <footer className="footer">
      react-use-scroll-block · <a href="https://unlicense.org/">Unlicense</a>
    </footer>
  </>
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Page />
  </StrictMode>,
);
