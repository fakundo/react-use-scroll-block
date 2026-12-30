const SCROLLBAR = Symbol.for('react-use-scroll-block.scrollbar.v1');

type ScrollDocument = Document & {
  [SCROLLBAR]?: { count: number; restore: () => void };
};

const OVERFLOW_PROPERTIES = [
  'overflow',
  'overflow-x',
  'overflow-y',
  'overflow-block',
  'overflow-inline',
];

interface StyleProperty {
  value: string;
  priority: string;
}

const readStyleProperty = (style: CSSStyleDeclaration, key: string): StyleProperty => ({
  value: style.getPropertyValue(key),
  priority: style.getPropertyPriority(key),
});

const hideLogicalOverflow = (style: CSSStyleDeclaration) => {
  style.setProperty('overflow-block', 'hidden', 'important');
  style.setProperty('overflow-inline', 'hidden', 'important');

  return () => {
    style.removeProperty('overflow-block');
    style.removeProperty('overflow-inline');
  };
};

const hidePhysicalOverflow = (style: CSSStyleDeclaration, saved?: Map<string, StyleProperty>) => {
  style.setProperty('overflow', 'hidden', 'important');

  return () => {
    style.removeProperty('overflow');

    // Removing the shorthand already cleared the physical axes.
    saved?.forEach(({ value, priority }, key) => {
      if (key === 'overflow-block' || key === 'overflow-inline') {
        style.removeProperty(key);
      }

      style.setProperty(key, value, priority);
    });
  };
};

const hideOverflow = (style: CSSStyleDeclaration, computed: CSSStyleDeclaration) => {
  const { length } = style;
  if (!length) {
    return hidePhysicalOverflow(style);
  }

  const saved = new Map<string, StyleProperty>();
  const hasLogicalOverflow =
    !!style.getPropertyValue('overflow-block') || !!style.getPropertyValue('overflow-inline');
  const canUseLogicalAxes = !hasLogicalOverflow && 'overflowBlock' in style;

  // Skip theme variables only when both axes are readable and their order is irrelevant.
  if (!hasLogicalOverflow && length > OVERFLOW_PROPERTIES.length) {
    const x = readStyleProperty(style, 'overflow-x');
    const y = readStyleProperty(style, 'overflow-y');
    if (x.value && y.value) {
      saved.set('overflow-x', x);
      saved.set('overflow-y', y);
      return hidePhysicalOverflow(style, saved);
    }
  }

  for (let i = 0; i < length; i += 1) {
    const key = style.item(i);
    if (!OVERFLOW_PROPERTIES.includes(key)) {
      continue;
    }

    const property = readStyleProperty(style, key);
    if (!property.value) {
      // CSSOM may only serialize overflow: var(...) as a whole.
      if (canUseLogicalAxes) {
        return hideLogicalOverflow(style);
      }

      if (style.overflow) {
        saved.set('overflow', readStyleProperty(style, 'overflow'));
        continue;
      }

      property.value = computed.getPropertyValue(key);
    }

    saved.set(key, property);
  }

  return hidePhysicalOverflow(style, saved);
};

const applyScrollStyle = (
  element: HTMLElement,
  apply: (style: CSSStyleDeclaration) => () => void,
) => {
  const hadStyleAttribute = element.hasAttribute('style');
  const restore = apply(element.style);

  return () => {
    restore();

    // Chromium can defer syncing CSSOM writes until the attribute is read.
    if (!hadStyleAttribute && !element.style.length && element.hasAttribute('style')) {
      element.removeAttribute('style');
    }
  };
};

const reserveGutter = (style: CSSStyleDeclaration) => {
  const { value, priority } = readStyleProperty(style, 'scrollbar-gutter');
  style.setProperty('scrollbar-gutter', 'stable', 'important');

  return () => style.setProperty('scrollbar-gutter', value, priority);
};

const getOverflowTarget = (
  root: HTMLElement,
  rootStyle: CSSStyleDeclaration,
): [HTMLElement, CSSStyleDeclaration] => {
  const { body } = document;

  if (!body || rootStyle.overflow !== 'visible' || rootStyle.contain !== 'none') {
    return [root, rootStyle];
  }

  // Keep body overflow propagated to the viewport to avoid creating a second scroller.
  const bodyStyle = getComputedStyle(body);
  const isBodyOverflowPropagated =
    bodyStyle.overflow !== 'visible' &&
    bodyStyle.contain === 'none' &&
    bodyStyle.display !== 'none';

  return isBodyOverflowPropagated ? [body, bodyStyle] : [root, rootStyle];
};

const applyPageStyles = () => {
  const root = document.documentElement;
  const rootStyle = getComputedStyle(root);
  const [target, computed] = getOverflowTarget(root, rootStyle);
  const shouldReserveSpace =
    rootStyle.scrollbarGutter === 'auto' && window.innerWidth > root.clientWidth;

  const restoreOverflow = applyScrollStyle(target, (style) => hideOverflow(style, computed));
  const restoreGutter = shouldReserveSpace ? applyScrollStyle(root, reserveGutter) : undefined;

  return () => {
    restoreGutter?.();
    restoreOverflow();
  };
};

export const hidePageScrollBar = () => {
  const doc = document as ScrollDocument;
  const state = (doc[SCROLLBAR] ??= { count: 0, restore: applyPageStyles() });
  state.count += 1;

  return () => {
    state.count -= 1;

    if (!state.count) {
      state.restore();
      delete doc[SCROLLBAR];
    }
  };
};
