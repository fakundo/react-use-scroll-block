import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { PortalLists } from '../../demo/examples/PortalLists';
import '../../demo/styles.css';

// The portal host is outside the React root so a DOM ancestor cannot grant access.
const host = document.getElementById('portal')!;

const App = () => {
  const [enabled, setEnabled] = useState(false);
  const [hideScrollBar, setHideScrollBar] = useState(false);

  return (
    <>
      <div style={{ gridColumn: '1 / -1' }}>
        <button type="button" aria-pressed={enabled} onClick={() => setEnabled(!enabled)}>
          Scroll lock
        </button>
        <label>
          <input
            type="checkbox"
            checked={hideScrollBar}
            onChange={(ev) => setHideScrollBar(ev.target.checked)}
          />
          Hide page scrollbar
        </label>
      </div>
      <PortalLists enabled={enabled} hideScrollBar={hideScrollBar} host={host} />
    </>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
