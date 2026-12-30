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
  host,
  ...options
}: UseScrollBlockOptions & { host: HTMLElement }) => {
  const scrollProps = useScrollBlock(options);

  return (
    <>
      <List title="Outside" blocked={options.enabled ?? true} capture />
      <div {...scrollProps}>
        <List title="Inside" blocked={false} />
        {createPortal(<List title="Portal" blocked={false} />, host)}
      </div>
    </>
  );
};

export const PortalExample = (props: Pick<UseScrollBlockOptions, 'enabled' | 'hideScrollBar'>) => {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const [lastCallback, setLastCallback] = useState('None yet');
  const lockState = props.enabled === false ? 'off' : 'on';

  return (
    <div className="lists">
      {host && (
        <PortalLists
          {...props}
          host={host}
          onWheelCapture={() => setLastCallback(`onWheelCapture · lock ${lockState}`)}
          onTouchMoveCapture={() => setLastCallback(`onTouchMoveCapture · lock ${lockState}`)}
        />
      )}
      <div ref={setHost} />
      <output>
        Last callback <code>{lastCallback}</code>
      </output>
    </div>
  );
};
