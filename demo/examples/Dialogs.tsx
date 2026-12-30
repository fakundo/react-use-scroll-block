import { useId, useRef, useState } from 'react';
import { useScrollBlock } from '../../src';
import './Dialogs.css';

interface PanelProps {
  title: string;
  children?: React.ReactNode;
}

const Panel = ({ title, children }: PanelProps) => {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const [hideScrollBar, setHideScrollBar] = useState(false);
  const scrollProps = useScrollBlock({ enabled: open, hideScrollBar });

  const handleOpen = (ev: React.MouseEvent<HTMLButtonElement>) => {
    // Let the native dialog restore focus even when a click leaves the button unfocused.
    ev.currentTarget.focus({ preventScroll: true });
    ref.current?.showModal();
    setOpen(true);
  };

  const handleClose = (ev: React.SyntheticEvent<HTMLDialogElement>) => {
    if (ev.target === ev.currentTarget) {
      setOpen(false);
    }
  };

  return (
    <>
      <button type="button" onClick={handleOpen}>
        Open {title}
      </button>
      <dialog
        {...scrollProps}
        className="panel"
        ref={ref}
        aria-labelledby={titleId}
        onClose={handleClose}
      >
        <form method="dialog">
          <strong id={titleId}>{title}</strong>
          <button type="submit">Close</button>
        </form>
        <label className="switch">
          <input
            type="checkbox"
            checked={hideScrollBar}
            onChange={(ev) => setHideScrollBar(ev.target.checked)}
          />
          Hide page scrollbar
        </label>
        <ol tabIndex={0} aria-label={title}>
          {Array.from({ length: 30 }, (_, index) => (
            <li key={index}>
              {title} item {index + 1}
            </li>
          ))}
        </ol>
        {children}
      </dialog>
    </>
  );
};

export const Dialogs = () => (
  <Panel title="Library">
    <Panel title="Collection" />
  </Panel>
);
