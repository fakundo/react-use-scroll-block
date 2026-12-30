import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useScrollBlock, type UseScrollBlockOptions } from '../../src';
import './PortalLists.css';

const rows = Array.from({ length: 60 }, (_, i) => i + 1);
const stop = (ev: React.UIEvent) => ev.stopPropagation();

const List = ({
  title,
  blocked,
  capture,
}: {
  title: string;
  blocked: boolean;
  capture?: boolean;
}) => (
  <section className={blocked ? 'list blocked' : 'list'}>
    <header>
      <h4>{title}</h4>
      <span>{blocked ? 'Locked' : 'Open'}</span>
    </header>
    <ol
      aria-label={title}
      tabIndex={0}
      onWheelCapture={capture ? stop : undefined}
      onTouchMoveCapture={capture ? stop : undefined}
    >
      {rows.map((n) => (
        <li key={n}>
          <b>{String(n).padStart(2, '0')}</b>
          <i style={{ width: 30 + ((n * 37) % 62) + '%' }} />
        </li>
      ))}
    </ol>
  </section>
);

export const PortalLists = ({
  enabled = true,
  hideScrollBar,
  host,
}: UseScrollBlockOptions & { host: HTMLElement }) => {
  const scrollProps = useScrollBlock({ enabled, hideScrollBar });

  return (
    <>
      <List title="Outside" blocked={enabled} capture />
      <div {...scrollProps}>
        <List title="Inside" blocked={false} />
        {createPortal(<List title="Portal" blocked={false} />, host)}
      </div>
    </>
  );
};

export const PortalExample = (props: UseScrollBlockOptions) => {
  const [host, setHost] = useState<HTMLDivElement | null>(null);

  return (
    <div className="lists">
      {host && <PortalLists {...props} host={host} />}
      <div ref={setHost} />
    </div>
  );
};
