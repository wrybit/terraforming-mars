// Elements whose own attributes change in every frame (scroll edge fades, overlay scrollbars, resize handles) carry
// this attribute: those changes never show or hide a hotkey item, and refreshing the key caps for each of them
// dropped frames while scrolling and moving the mouse (hotkeyDispatcher.ts watches the whole page)
export const HOTKEY_IGNORE_ATTRIBUTES = 'data-hotkey-ignore-attributes';

export function markHotkeyIgnored(element: Element): void {
  element.setAttribute(HOTKEY_IGNORE_ATTRIBUTES, '');
}

export function isIgnoredAttributeChange(record: MutationRecord): boolean {
  return record.type === 'attributes' && record.target instanceof Element && record.target.hasAttribute(HOTKEY_IGNORE_ATTRIBUTES);
}

// Text that changes by itself every second (the player clocks) never shows or hides a hotkey item either. Each tick
// refreshed the key caps, which cost a style recalculation of the whole page per clock and second; with the frosted
// surfaces that dropped frames, visible as boxes flashing empty (flicker)
export const HOTKEY_IGNORE_CONTENT = 'data-hotkey-ignore-content';

function isInsideIgnoredContent(node: Node): boolean {
  const element = node instanceof Element ? node : node.parentElement;
  return element !== null && element.closest(`[${HOTKEY_IGNORE_CONTENT}]`) !== null;
}

/** Changes the key caps can skip: attributes of marked elements, content inside marked elements */
export function isIgnoredChange(record: MutationRecord): boolean {
  if (record.type === 'attributes') {
    return isIgnoredAttributeChange(record);
  }
  return isInsideIgnoredContent(record.target);
}
