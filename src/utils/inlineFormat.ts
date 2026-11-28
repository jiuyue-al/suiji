const PRESET_COLOR_TO_TOKEN: Record<string, string> = {
  '#f5ecc8': 'yellow',
  'rgb(245, 236, 200)': 'yellow',
  '#fef08a': 'yellow',
  'rgb(254, 240, 138)': 'yellow',
  '#d9ece2': 'green',
  'rgb(217, 236, 226)': 'green',
  '#dae7f3': 'blue',
  'rgb(218, 231, 243)': 'blue',
  '#f2dfe3': 'pink',
  'rgb(242, 223, 227)': 'pink',
  '#e7e0f2': 'purple',
  'rgb(231, 224, 242)': 'purple',
};

function isTransparentBg(bg: string): boolean {
  const v = bg.trim().toLowerCase();
  return !v || v === 'transparent' || v === 'initial' || v === 'inherit' || v === 'rgba(0, 0, 0, 0)';
}

function isHighlightElement(el: HTMLElement): boolean {
  if (el.classList.contains('outline-editable')) return false;
  if (el.tagName === 'MARK') return true;
  const bg = el.style?.backgroundColor || '';
  return !isTransparentBg(bg);
}

function getEditableRoot(node: Node | null): HTMLElement | null {
  const el = node instanceof HTMLElement ? node : node?.parentElement;
  return el?.closest('.outline-editable') as HTMLElement | null;
}

function findClosestHighlightAncestor(node: Node | null, root: HTMLElement): HTMLElement | null {
  let cur: Node | null = node;
  while (cur && cur !== root) {
    if (cur instanceof HTMLElement && isHighlightElement(cur)) {
      return cur;
    }
    cur = cur.parentNode;
  }
  return null;
}

function unwrapElement(el: HTMLElement): void {
  const parent = el.parentNode;
  if (!parent) return;
  while (el.firstChild) {
    parent.insertBefore(el.firstChild, el);
  }
  parent.removeChild(el);
}

function cleanHighlightInSubtree(container: DocumentFragment | HTMLElement): void {
  const marks = Array.from(container.querySelectorAll('mark'));
  marks.forEach((m) => unwrapElement(m as HTMLElement));

  const styled = Array.from(container.querySelectorAll<HTMLElement>('[style]'));
  styled.forEach((el) => {
    if (el.style.backgroundColor) {
      el.style.removeProperty('background-color');
    }
    if (el.style.background) {
      el.style.removeProperty('background');
    }
    if (!el.getAttribute('style')?.trim()) {
      el.removeAttribute('style');
    }
    if (el.tagName === 'SPAN' && el.attributes.length === 0) {
      unwrapElement(el);
    }
  });
}

/**
 * Detect whether the current selection is inside or contains any highlight (<mark> or inline background-color).
 */
export function isSelectionHighlighted(sel: Selection | null): boolean {
  if (!sel || sel.isCollapsed || sel.rangeCount === 0) return false;
  const range = sel.getRangeAt(0);
  const root = getEditableRoot(range.commonAncestorContainer);
  if (!root) return false;

  if (
    findClosestHighlightAncestor(range.startContainer, root) ||
    findClosestHighlightAncestor(range.endContainer, root) ||
    findClosestHighlightAncestor(range.commonAncestorContainer, root)
  ) {
    return true;
  }

  const frag = range.cloneContents();
  if (frag.querySelector('mark')) return true;
  const styled = Array.from(frag.querySelectorAll<HTMLElement>('[style]'));
  return styled.some((el) => !isTransparentBg(el.style.backgroundColor || ''));
}

/**
 * Split any ancestor highlight elements (<mark> or inline background-color) around the given range
 * so that the selected text is cleanly unwrapped without losing surrounding highlights or text.
 */
export function removeHighlightFromSelection(sel: Selection | null): boolean {
  if (!sel || sel.isCollapsed || sel.rangeCount === 0) return false;
  let range = sel.getRangeAt(0);
  const root = getEditableRoot(range.commonAncestorContainer);
  if (!root) return false;

  // Step 1: If selection is inside one or more highlight ancestors, split each ancestor cleanly
  let guard = 0;
  while (guard < 8) {
    guard += 1;
    const ancestor = findClosestHighlightAncestor(range.commonAncestorContainer, root);
    if (!ancestor) break;

    // Extract before / selected / after relative to ancestor
    const beforeRange = document.createRange();
    beforeRange.selectNodeContents(ancestor);
    beforeRange.setEnd(range.startContainer, range.startOffset);
    const beforeFrag = beforeRange.extractContents();

    const afterRange = document.createRange();
    afterRange.selectNodeContents(ancestor);
    afterRange.setStart(range.endContainer, range.endOffset);
    const afterFrag = afterRange.extractContents();

    const midFrag = document.createDocumentFragment();
    while (ancestor.firstChild) {
      midFrag.appendChild(ancestor.firstChild);
    }
    cleanHighlightInSubtree(midFrag);

    const parent = ancestor.parentNode;
    if (!parent) break;

    // Re-insert before (if non-empty)
    if (beforeFrag.textContent || beforeFrag.querySelector('*')) {
      const beforeEl = ancestor.cloneNode(false) as HTMLElement;
      beforeEl.appendChild(beforeFrag);
      parent.insertBefore(beforeEl, ancestor);
    }

    // Track inserted mid nodes so we can restore selection onto them
    const midNodes = Array.from(midFrag.childNodes);
    parent.insertBefore(midFrag, ancestor);

    // Re-insert after (if non-empty)
    if (afterFrag.textContent || afterFrag.querySelector('*')) {
      const afterEl = ancestor.cloneNode(false) as HTMLElement;
      afterEl.appendChild(afterFrag);
      parent.insertBefore(afterEl, ancestor);
    }

    parent.removeChild(ancestor);

    if (midNodes.length > 0) {
      const nextRange = document.createRange();
      nextRange.setStartBefore(midNodes[0]);
      nextRange.setEndAfter(midNodes[midNodes.length - 1]);
      sel.removeAllRanges();
      sel.addRange(nextRange);
      range = nextRange;
    } else {
      break;
    }
  }

  // Step 2: Handle partial boundary overlaps & nested highlight elements inside the selection
  const frag = range.extractContents();
  cleanHighlightInSubtree(frag);
  const insertedNodes = Array.from(frag.childNodes);
  range.insertNode(frag);

  // Clean up any empty <mark> or empty <span> left behind at split boundaries
  root.querySelectorAll('mark').forEach((m) => {
    if (!m.textContent && !m.querySelector('img, br')) {
      m.remove();
    }
  });

  if (insertedNodes.length > 0) {
    const finalRange = document.createRange();
    finalRange.setStartBefore(insertedNodes[0]);
    finalRange.setEndAfter(insertedNodes[insertedNodes.length - 1]);
    sel.removeAllRanges();
    sel.addRange(finalRange);
  }

  return true;
}

/**
 * Apply semantic highlight (<mark data-hl="...">) to the current selection.
 * Always removes existing highlights in the selection first so highlights never nest.
 */
export function applyHighlightToSelection(sel: Selection | null, color?: string): boolean {
  if (!sel || sel.isCollapsed || sel.rangeCount === 0) return false;
  const root = getEditableRoot(sel.getRangeAt(0).commonAncestorContainer);
  if (!root) return false;

  removeHighlightFromSelection(sel);
  if (sel.rangeCount === 0 || sel.isCollapsed) return false;

  const range = sel.getRangeAt(0);
  const frag = range.extractContents();
  cleanHighlightInSubtree(frag);

  const mark = document.createElement('mark');
  const normalized = color?.trim().toLowerCase() || '';
  if (!normalized) {
    mark.setAttribute('data-hl', 'yellow');
  } else if (PRESET_COLOR_TO_TOKEN[normalized]) {
    mark.setAttribute('data-hl', PRESET_COLOR_TO_TOKEN[normalized]);
  } else {
    mark.setAttribute('data-hl', 'custom');
    mark.style.backgroundColor = color!;
  }

  mark.appendChild(frag);
  range.insertNode(mark);

  const nextRange = document.createRange();
  nextRange.selectNodeContents(mark);
  sel.removeAllRanges();
  sel.addRange(nextRange);
  return true;
}

/**
 * Clear all inline formatting including <mark>, <code>, inline background-color, text color, bold/italic/etc.
 */
export function clearAllFormatFromSelection(sel: Selection | null): boolean {
  if (!sel || sel.isCollapsed || sel.rangeCount === 0) return false;
  const root = getEditableRoot(sel.getRangeAt(0).commonAncestorContainer);
  if (!root) return false;

  removeHighlightFromSelection(sel);

  // Unwrap <code> if selection is inside one
  if (sel.rangeCount > 0) {
    const r = sel.getRangeAt(0);
    let cur: Node | null = r.commonAncestorContainer;
    while (cur && cur !== root) {
      if (cur instanceof HTMLElement && cur.tagName === 'CODE') {
        unwrapElement(cur);
        break;
      }
      cur = cur.parentNode;
    }
  }

  document.execCommand('removeFormat', false);
  // Second pass to guarantee no <mark> or inline background-color survived
  removeHighlightFromSelection(sel);
  return true;
}

/**
 * Strip all inline highlights (<mark> and inline background-color) from an HTML string.
 */
export function stripHtmlHighlights(html: string): string {
  if (!html) return html;
  const div = document.createElement('div');
  div.innerHTML = html;
  cleanHighlightInSubtree(div);
  return div.innerHTML;
}

/**
 * Sanitize pasted HTML so light-mode background colors / page colors never pollute Dark Mode.
 */
export function sanitizePastedHtml(html: string): string {
  if (!html) return '';
  const div = document.createElement('div');
  div.innerHTML = html;

  // Remove script/style/meta tags
  div.querySelectorAll('script, style, meta, link').forEach((el) => el.remove());

  div.querySelectorAll<HTMLElement>('*').forEach((el) => {
    // Strip inline styles that break Dark Mode or typography
    el.style.removeProperty('background');
    el.style.removeProperty('background-color');
    el.style.removeProperty('color');
    el.style.removeProperty('font-family');
    el.style.removeProperty('font-size');
    el.style.removeProperty('line-height');
    if (!el.getAttribute('style')?.trim()) {
      el.removeAttribute('style');
    }
    el.removeAttribute('class');
    if ((el.tagName === 'SPAN' || el.tagName === 'FONT') && el.attributes.length === 0) {
      unwrapElement(el);
    }
  });

  return div.innerHTML;
}
