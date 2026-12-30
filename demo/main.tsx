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
  const scrollProps = useScrollBlock({ enabled: open });

  return (
    <section {...scrollProps} hidden={!open} style={{ maxHeight: '60vh', overflow: 'auto' }}>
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
    description: 'Pass your panel’s open state so the page can scroll again when the panel closes.',
  },
  {
    name: 'hideScrollBar',
    type: 'boolean',
    defaultValue: 'false',
    description:
      'Hide the page scrollbar and block keyboard scrolling on the page. The panel keeps its own scrollbar.',
  },
];

const RESULT: ApiRow[] = [
  {
    name: 'onWheelCapture',
    type: 'React.WheelEventHandler',
    description: 'Tells the hook when someone uses a mouse wheel or trackpad inside the panel.',
  },
  {
    name: 'onTouchMoveCapture',
    type: 'React.TouchEventHandler',
    description: 'Tells the hook when someone swipes inside the panel or one of its portals.',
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
      'With the lock on, try scrolling each list. Inside and Portal both move. Outside stays still. The portal works because React still sends its events through the panel.',
    Component: PortalExample,
    ...getSource('PortalLists'),
  },
  {
    id: 'nested',
    title: 'Nested scroll areas',
    tags: ['scroll chaining', 'boundaries'],
    description:
      'Scroll down to the last chapter, then keep going. The handbook scrolls to the appendix. Once you reach the end of the handbook, the page behind it stays put.',
    Component: NestedLists,
    ...getSource('NestedLists'),
  },
  {
    id: 'horizontal',
    title: 'Horizontal scrolling',
    tags: ['trackpad', 'RTL'],
    description:
      'Swipe sideways across the colors, then try scrolling down over them. The palette moves sideways while the page stays still. Turn on “Right to left” and try again.',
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
        Try scrolling with <em>Scroll lock</em> off, then turn it on and repeat the same gesture.
        Try <em>Hide page scrollbar</em> and watch the toolbar as the scrollbar disappears. Press{' '}
        <em>Esc</em> or tap <em>Unlock</em> to move on. Open <em>Source</em> for the React code and
        CSS.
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
          description="Open Library and scroll a few items down. Open Collection and scroll its list. Close Collection and you’ll find Library right where you left it."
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
        Scroll to the end of a dialog and keep going. Whether you use a mouse wheel, a trackpad or
        your finger, the page behind it stays right where you left it.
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
        <p>
          Want to try it first? Jump to the <a href="#portals">three lists</a> and turn on{' '}
          <em>Scroll lock</em>.
        </p>
        <p>
          To use the hook in your app, run <code>npm ci</code> and <code>npm pack</code> in the
          package directory. Then run this command in your app, adjusting the path to the archive.
        </p>
        <Code lang="bash">
          npm install ../react-use-scroll-block/react-use-scroll-block-0.1.0.tgz
        </Code>
        <p>
          Pass the same <code>open</code> flag you use to show the panel. Spread the returned props
          on the panel itself. You can keep your existing markup and ref.
        </p>
        <Code>{USAGE}</Code>
      </section>

      <Examples />

      <section id="how">
        <h2>How it works</h2>
        <ol className="steps">
          <li>
            <strong>Open the panel.</strong> The hook starts listening for mouse wheel, trackpad and
            touch gestures on the page.
          </li>
          <li>
            <strong>Scroll a list.</strong> React sends the event through the panel, even when
            you’ve used <code>createPortal</code> to display the list elsewhere.
          </li>
          <li>
            <strong>Reach the last item.</strong> If the panel has more content below the list, you
            can keep scrolling through it. Scrolling stops at the edge of the panel.
          </li>
          <li>
            <strong>Close the panel.</strong> The previous panel can scroll again. Once you close
            the last panel, the hook removes its listeners and the page scrolls as usual.
          </li>
        </ol>
        <div className="compare">
          <div>
            <h3>A menu inside a drawer</h3>
            <p>
              Call the hook once on the drawer. A menu it renders through a portal can scroll
              without a second hook.
            </p>
          </div>
          <div>
            <h3>A dialog on top of a drawer</h3>
            <p>
              Give each panel its own hook. The last one you enable gets to scroll. If both open
              together, use <code>enabled</code> to choose which one.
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
          If the panel only mounts while open, call <code>useScrollBlock()</code>. If it stays
          mounted while hidden, pass its open state to <code>enabled</code>. The options type is{' '}
          <code>UseScrollBlockOptions</code>.
        </p>
        <ApiTable rows={OPTIONS} />
        <h3>
          <code>ScrollBlockProps</code>
        </h3>
        <p>
          The hook returns two stable event handlers. Pass both to the same DOM element. They also
          cover menus that the panel renders through a portal.
        </p>
        <ApiTable rows={RESULT} />
        <p>
          Already using <code>onWheelCapture</code>? Call both handlers in one function. Otherwise,
          the last prop in your JSX overwrites the first.
        </p>
        <Code>{`const scrollProps = useScrollBlock();

return (
  <div
    {...scrollProps}
    onWheelCapture={(event) => {
      scrollProps.onWheelCapture(event);
      handleWheel(event);
    }}
  />
);`}</Code>
      </section>

      <section id="styling">
        <h2>Styling</h2>
        <p>
          If the panel grows to fit all its content, there’s nothing inside it to scroll. Give it a
          maximum height and let the browser scroll the extra content.
        </p>
        <Code lang="css">{`.panel {
  max-height: 60vh;
  overflow-y: auto;
}`}</Code>
        <p>
          The page scrollbar stays visible by default. With <code>hideScrollBar: true</code>, the
          hook sets <code>overflow: hidden</code> on whichever element controls page scrolling,{' '}
          <code>html</code> or <code>body</code>. If the vertical scrollbar takes up space, the hook
          reserves its width with <code>scrollbar-gutter: stable</code> to prevent a sideways jump.
        </p>
        <p>
          The scrollbar stays hidden as long as any open panel requests it. After that, the hook
          restores the original values of the properties it changed. Any edits you made to those
          properties while the scrollbar was hidden are lost.
        </p>
      </section>

      <section id="support">
        <h2>Browser support</h2>
        <p>
          We test wheel scrolling in Chromium, Firefox and WebKit. The swipe tests run in Chromium.
          Try the examples on the phones and tablets your audience uses, too.
        </p>
        <p>
          You can use the hook with server rendering. It starts listening for gestures when React
          mounts the enabled panel in the browser.
        </p>
      </section>

      <section id="limitations">
        <h2>Limitations</h2>
        <ul className="notes">
          <li>
            By default you can still scroll the page with the keyboard or drag its scrollbar. Hiding
            the scrollbar blocks both. Focus and programmatic scrolling can still move the page.
          </li>
          <li>
            Browsers without <code>scrollbar-gutter</code> support may shift content. In horizontal
            writing modes, hiding a horizontal scrollbar can change the available height. For a
            fixed panel spanning the viewport, prefer <code>inset-inline: 0</code> to{' '}
            <code>width: 100vw</code>, which can change when a gutter is reserved.
          </li>
          <li>
            Pinch zoom and Ctrl + wheel stay available. A gesture that the browser has already taken
            over may continue scrolling.
          </li>
          <li>
            Turn the lock on before a swipe starts. If the hook misses the start of a swipe, it may
            block the first movement until it knows the direction.
          </li>
          <li>
            Let wheel and touch events reach the panel. If a parent needs to call{' '}
            <code>stopPropagation()</code>, do it while the event bubbles back up.
          </li>
          <li>
            Native handlers that stop events at the window or call{' '}
            <code>stopImmediatePropagation()</code> can interrupt capture.
          </li>
          <li>
            Each document has its own locks. Iframes and closed shadow roots need separate handling.
          </li>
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
