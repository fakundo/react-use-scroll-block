# react-use-scroll-block

**[Demo and docs](https://fakundo.github.io/react-use-scroll-block/)**

`useScrollBlock` keeps mouse wheel, trackpad and touch scrolling inside your panel, including menus rendered through React portals.

## Installation

```sh
npm install react-use-scroll-block
```

## Usage

Pass the drawer’s open state to `enabled`. Spread the returned props on the scrollable element.

```tsx
import { useScrollBlock } from 'react-use-scroll-block';

type FilterDrawerProps = { open: boolean; children: React.ReactNode };

export const FilterDrawer = ({ open, children }: FilterDrawerProps) => {
  const scrollProps = useScrollBlock({ enabled: open });

  return (
    <aside {...scrollProps} hidden={!open} style={{ maxHeight: '60vh', overflow: 'auto' }}>
      {children}
    </aside>
  );
};
```

Set a height limit and `overflow: auto` so the drawer can scroll. If it unmounts when closed, you can call `useScrollBlock()` without options.

### React portals

Use `createPortal` from `react-dom` to render a menu outside the drawer. It shares the drawer’s lock because it’s still a child in the React tree.

```tsx
<aside {...scrollProps} hidden={!open} style={{ maxHeight: '60vh', overflow: 'auto' }}>
  {children}
  {open && createPortal(<div style={{ maxHeight: 240, overflow: 'auto' }}>{menu}</div>, host)}
</aside>
```

If `host` is outside the drawer, `hidden` won’t hide the menu. Render the portal only while the drawer is open.

## API

| Option               | Default | Description                                                       |
| -------------------- | ------- | ----------------------------------------------------------------- |
| `enabled`            | `true`  | Set to `false` to release this panel’s lock.                      |
| `hideScrollBar`      | `false` | Hide the page scrollbar and block keyboard scrolling on the page. |
| `onWheelCapture`     | —       | Receive wheel and trackpad events during capture.                 |
| `onTouchMoveCapture` | —       | Receive touch movement events during capture.                     |

`useScrollBlock` returns two handlers, `onWheelCapture` and `onTouchMoveCapture`. Spread both on the same element. Their references stay stable even when your callbacks change.

TypeScript users can import `UseScrollBlockOptions` and `ScrollBlockProps`.

### Using your own handlers

If your panel already handles wheel or touch events, pass either callback or both to the hook. Setting the same props after `{...scrollProps}` on the element would overwrite the hook’s handlers.

```tsx
const scrollProps = useScrollBlock({
  enabled: open,
  onWheelCapture: handleWheel,
  onTouchMoveCapture: handleTouchMove,
});

return <aside {...scrollProps}>{children}</aside>;
```

The hook checks the scroll lock first, then calls your handler with the same React event. Your handlers still run when `enabled` is `false`.

### Hiding the page scrollbar

```tsx
const scrollProps = useScrollBlock({ enabled: open, hideScrollBar: true });
```

By default, you can still drag the page scrollbar or scroll the page with the keyboard. Set `hideScrollBar` to `true` to block both. The panel keeps its own scrollbar.

<details>
<summary>Layout and inline styles</summary>

The hook sets `overflow: hidden` on `html` or `body`. If a vertical scrollbar takes up space, `scrollbar-gutter: stable` reserves its width. Existing gutters stay in place.

Browsers without gutter support may shift content. For a full-width fixed panel, use `inset-inline: 0` to avoid width changes with `100vw`. Hiding a horizontal scrollbar can change the available height.

On release, the hook restores the inline properties it changed, including their priorities. Edits to those properties during the lock are lost. Other styles stay untouched.

If the browser can’t read one axis of `overflow: var(...)`, the hook uses logical properties where possible. Otherwise it restores the computed value from when the lock began. That axis then stops tracking the variable.

</details>

### Nested panels

Give each independent panel its own hook. The last panel you enable takes priority. Closing it restores the previous lock.

If both panels open together, choose which one can scroll with `enabled`.

```tsx
const parentProps = useScrollBlock({ enabled: open && !childOpen });
const childProps = useScrollBlock({ enabled: childOpen });
```

The page scrollbar stays hidden as long as any active panel requests it. Toggling `hideScrollBar` doesn’t affect priority.

### Content Security Policy

`hideScrollBar` updates individual CSS properties and works with `style-src-attr 'none'`. If your policy blocks inline styles, move the example’s CSS into a stylesheet.

## Behavior and limits

- **Zoom and focus.** Pinch zoom and Ctrl + wheel still work. Moving focus or calling `scrollIntoView()` can move the page.
- **Touch.** Enable the lock before a swipe starts. Otherwise, the first movement may be blocked or the browser may keep scrolling.
- **Event handlers.** Let events reach the panel during capture. If a parent needs `stopPropagation()`, call it during bubbling. Native listeners can interrupt capture with `stopImmediatePropagation()`.
- **Layouts.** The hook supports horizontal lists, right-to-left text, vertical writing modes and reversed flex layouts.
- **Server rendering.** The hook starts listening in the browser and removes its listeners when the last lock ends.
- **Document boundaries.** Locks work within one document, including open shadow roots. Iframes and closed shadow roots need separate handling.

## Development

Run the demo locally with Node.js 24 and npm.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. Each example includes its React code and CSS under **Source**.

Run the checks in a second terminal. Build the library before Playwright so the tests use the current ESM and CommonJS files.

```sh
npm run format:check
npm test
npm run build
npm run build:demo
npx playwright install chromium firefox webkit
npm run test:e2e
npm pack
```
