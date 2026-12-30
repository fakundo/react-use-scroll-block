import { useState } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { useScrollBlock as useParentLock } from '../../dist/index.js';
import { useScrollBlock as useChildLock } from '../../dist/index.cjs';

const list = { width: 200, height: 110, overflow: 'auto' };

const Panels = () => {
  const [open, setOpen] = useState(false);
  const [hideScrollBar, setHideScrollBar] = useState(false);
  const parentProps = useParentLock({ hideScrollBar });
  const childProps = useChildLock({ hideScrollBar: true });

  return (
    <>
      <button onClick={() => setOpen(!open)}>Toggle child</button>
      <label>
        <input
          type="checkbox"
          checked={hideScrollBar}
          onChange={(ev) => setHideScrollBar(ev.target.checked)}
        />
        Hide page scrollbar from parent
      </label>
      <div id="parent" {...parentProps} style={list}>
        <div style={{ height: 800 }}>Parent</div>
        {open &&
          createPortal(
            <div id="child" {...childProps} style={list}>
              <div style={{ height: 800 }}>Child</div>
            </div>,
            document.body,
          )}
      </div>
    </>
  );
};

createRoot(document.getElementById('root')).render(<Panels />);
