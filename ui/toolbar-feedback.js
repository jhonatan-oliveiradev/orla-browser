// Move existing controls rather than cloning them: IDs, handlers and disabled
// states remain the same in the full and compact toolbar.
export function initToolbarTools({ toolbar, compactTools, toggle, fallback, media }) {
  const tools = [...toolbar.children];
  const doc = toolbar.ownerDocument;

  function setOpen(open) {
    toggle.setAttribute('aria-expanded', String(open));
    compactTools.hidden = !open;
  }

  function reconcile() {
    const focused = doc.activeElement;
    const compact = media.matches;
    const focusedTool = tools.includes(focused);
    if (!compact && focused === toggle) fallback.focus();
    toggle.hidden = !compact;
    toolbar.hidden = compact;
    setOpen(compact && focusedTool);
    (compact ? compactTools : toolbar).append(...tools);
    if (focusedTool) focused.focus();
  }

  toggle.addEventListener('click', () => {
    const open = compactTools.hidden;
    setOpen(open);
    if (open) tools.find((button) => !button.disabled)?.focus();
    else toggle.focus();
  });
  const dismiss = (event) => {
    if (event.key !== 'Escape' || compactTools.hidden) return;
    event.preventDefault();
    event.stopPropagation();
    setOpen(false);
    toggle.focus();
  };
  toggle.addEventListener('keydown', dismiss);
  compactTools.addEventListener('keydown', dismiss);
  media.addEventListener('change', reconcile);
  reconcile();
}

export function initShellStatus({ notice, message, announcer, dismiss, fallback }) {
  let source = null;
  function clear() {
    if (notice.contains(notice.ownerDocument.activeElement)) {
      (source?.getClientRects().length ? source : fallback).focus();
    }
    if (source) {
      source.removeAttribute('aria-invalid');
      const remaining = (source.getAttribute('aria-describedby') ?? '').split(/\s+/).filter((id) => id && id !== message.id);
      if (remaining.length) source.setAttribute('aria-describedby', remaining.join(' '));
      else source.removeAttribute('aria-describedby');
    }
    source = null;
    notice.hidden = true;
    message.textContent = '';
    announcer.textContent = '';
  }
  dismiss.addEventListener('click', clear);
  return {
    clear,
    clearFor(input) {
      if (input === source) clear();
    },
    show(text, input = null) {
      if (message.textContent === text && source === input && !notice.hidden) return;
      if (source && source !== input) clear();
      source = input;
      if (source) {
        const descriptions = (source.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
        source.setAttribute('aria-invalid', 'true');
        source.setAttribute('aria-describedby', [...new Set([...descriptions, message.id])].join(' '));
      }
      message.textContent = text;
      notice.hidden = false;
      announcer.textContent = text;
    },
  };
}
