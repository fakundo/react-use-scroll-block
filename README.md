# react-use-scroll-block

**Scroll a dialog or drawer without losing your place on the page.**

You’re halfway down a product list when you open the filters. You reach the last filter and keep swiping. The products behind the drawer stay put, so you can close it and pick up where you left off.

`useScrollBlock` keeps mouse wheel, trackpad and touch scrolling inside your panel, including menus rendered through React portals. The page scrollbar stays visible by default.

[Get started](#usage) · [Try the demo locally](#development) · [API](#api)

## Installation

All you need is React 18 or 19. The portal example also uses `react-dom`.

Run `npm ci` and `npm pack` in this repository. Then install the archive from your app’s directory. This example assumes the two projects sit side by side.

```sh
npm install ../react-use-scroll-block/react-use-scroll-block-0.1.0.tgz
```

## Usage

Pass the same `open` flag you use to show the drawer. Spread the returned props on the element you want people to scroll. You can keep your existing markup and ref.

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

The CSS gives the drawer room to scroll. The hook keeps scrolling from spilling onto the page when you reach either end. If your drawer only mounts while open, you can call `useScrollBlock()` without any options.

### What if the drawer opens a menu?

You only need one hook. Import `createPortal` from `react-dom` and render the menu inside the drawer’s JSX. React still sends the menu’s events through the drawer, even when the menu appears elsewhere in the DOM.

```tsx
<aside {...scrollProps} hidden={!open} style={{ maxHeight: '60vh', overflow: 'auto' }}>
  {children}
  {open && createPortal(<div style={{ maxHeight: 240, overflow: 'auto' }}>{menu}</div>, host)}
</aside>
```

Here, `host` is the DOM element where the menu appears. If it sits outside the drawer, hiding the drawer won’t hide the menu. That’s why the example checks `open` before rendering the portal.

The menu can scroll inside an external host while the host stays still. If the host sits inside the drawer, scrolling can continue up to the drawer’s edge.

## API

| Option          | Default | When to use it                                                                     |
| --------------- | ------- | ---------------------------------------------------------------------------------- |
| `enabled`       | `true`  | Pass `false` to let the page scroll again while the panel stays mounted.           |
| `hideScrollBar` | `false` | Set to `true` to hide the page scrollbar and block keyboard scrolling on the page. |

The hook returns two stable event handlers, `onWheelCapture` and `onTouchMoveCapture`. Attach both to the same DOM element. If you already handle either event, call both handlers so one doesn’t overwrite the other.

For TypeScript, import `UseScrollBlockOptions` for the options and `ScrollBlockProps` for the return value. Both ESM and CommonJS include type declarations.

### Hiding the page scrollbar

```tsx
const scrollProps = useScrollBlock({ enabled: open, hideScrollBar: true });
```

By default, you can still drag the page scrollbar or use the keyboard to scroll the page. Turn on `hideScrollBar` to block both while the panel is open. The panel keeps its own scrollbar.

To keep content from jumping sideways, the hook reserves the space the vertical scrollbar occupied. It adds no extra space on short pages or when scrollbars float over the content.

<details>
<summary>How this affects your layout and inline styles</summary>

The hook sets `overflow: hidden` on whichever element controls page scrolling, `html` or `body`. It uses `scrollbar-gutter: stable` on `html` to reserve space and respects existing gutters, including `stable both-edges`.

Browsers without `scrollbar-gutter` support may shift content. A fixed panel sized with `100vw` can change width when a gutter appears. For a full-width panel, use `inset-inline: 0`. In horizontal writing modes, hiding a horizontal scrollbar can also change the available height.

When the last panel that hides the scrollbar closes, the hook restores the original values and priorities of the inline properties it managed. That overwrites any changes you made to those properties during the lock. Other inline styles keep their latest values.

If you use `overflow: var(...)`, the browser may hide the value of one axis. The hook uses logical overflow properties to preserve the variable where possible. If the browser lacks support or a partial override conflicts with existing logical declarations, the hook restores that axis to its value when the lock began. Later changes to the variable won’t affect that axis.

</details>

### Nested panels

Suppose your drawer opens a second dialog. Give each panel its own hook. The most recently enabled panel gets to scroll. Close the dialog and you can scroll the drawer again.

If both panels can open at the same time, use `enabled` to choose which one should scroll.

```tsx
const parentProps = useScrollBlock({ enabled: open && !childOpen });
const childProps = useScrollBlock({ enabled: childOpen });
```

The page scrollbar stays hidden as long as any active panel requests it. Toggling `hideScrollBar` won’t change which panel can scroll.

### Content Security Policy

The hook leaves page styles alone by default. With `hideScrollBar` enabled, it changes individual CSS properties through the CSSOM. This works with `style-src-attr 'none'` without a nonce or an extra stylesheet. The browser may reformat the `style` attribute. If your policy blocks inline styles, move the example’s sizing and overflow rules into your stylesheet.

## Behavior and limits

**Can people still zoom?** Yes. Pinch to zoom and Ctrl + wheel still work.

**Why did the page move when I focused a field?** Moving focus or calling `scrollIntoView()` can move the page, even with `hideScrollBar`. Your app still manages focus and the layout around the on-screen keyboard.

**Why did the first swipe stop?** Enable the lock before the swipe starts. If the hook misses `touchstart`, it may block the first movement until it knows the direction. If the browser already controls the gesture, the hook can’t cancel it.

**Why won’t a list inside the panel scroll?** Check that the list has a height limit and `overflow: auto`. Then check that wheel and touch events reach the panel. If a React parent stops propagation during capture, the hook treats the gesture as outside the panel. Move `stopPropagation()` to the bubble phase. Native listeners that stop events at the window or call `stopImmediatePropagation()` can also interrupt capture.

**Does this work with server rendering?** Yes. The hook starts listening when React mounts the enabled panel in the browser. Closing the last panel removes the listeners.

<details>
<summary>Other layouts and document boundaries</summary>

- The hook handles right-to-left layouts, vertical writing modes, reversed flex layouts and fractional scroll positions. Swiping selected text follows the same rules as swiping anywhere else.
- Fixed and absolutely positioned children can scroll their own content. The hook skips intermediate lists outside the child’s scroll chain.
- Compatible ESM and CommonJS copies share locks in the same document. The order you enable panels determines priority, regardless of DOM nesting, focus or ARIA attributes.
- Menus in open shadow roots can scroll. Iframes, separate documents and closed shadow roots need their own handling.

</details>

## Development

To try the examples, run these commands with Node.js 24 and npm.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. In **React portals**, turn on **Scroll lock** and try all three lists. **Inside** and **Portal** should scroll. **Outside** and the page should stay still. Press **Esc** to unlock the page. Open **Source** on any example to see its TypeScript and CSS.

To run the checks and build the package, use a second terminal.

```sh
npm run format:check
npm test
npm run build
npm run build:demo
npx playwright install chromium firefox webkit
npm run test:e2e
npm pack
```

The library build runs lint and type checking. Run it before Playwright so the nested panel test uses both current builds. Playwright checks wheel scrolling in Chromium, Firefox and WebKit and simulates touch gestures in Chromium. The test page in `e2e/app/` puts the portal host outside the React root.
