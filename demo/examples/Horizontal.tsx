import { useState } from 'react';
import { useScrollBlock, type UseScrollBlockOptions } from '../../src';
import './Horizontal.css';

const colors = ['#574ace', '#c95452', '#007a74', '#ba5d14', '#1d69b7', '#ae387c', '#65647a'];

export const Horizontal = (options: UseScrollBlockOptions) => {
  const [rtl, setRtl] = useState(false);
  const scrollProps = useScrollBlock(options);

  return (
    <>
      <label className="switch">
        <input type="checkbox" checked={rtl} onChange={(ev) => setRtl(ev.target.checked)} />
        Right to left
      </label>
      <ul
        {...scrollProps}
        className="palette"
        aria-label="Palette"
        dir={rtl ? 'rtl' : 'ltr'}
        tabIndex={0}
      >
        {colors.map((color) => (
          <li key={color} style={{ backgroundColor: color }}>
            {color}
          </li>
        ))}
      </ul>
    </>
  );
};
