// Shared behaviour for the full-screen photo viewers (portfolio + client galleries).
// - Focus goes to the dialog itself, so no invisible prev/next button gets a focus ring.
// - A clear ✕ in the top corner, swipe down to close, and the phone's Back closes the
//   photo instead of leaving the page.
// - Left/right swipe calls `step`.
export function setupViewer(dialog: HTMLDialogElement, step: (dir: 1 | -1) => void) {
  dialog.tabIndex = -1;

  const x = document.createElement('button');
  x.type = 'button';
  x.className = 'v-x';
  x.setAttribute('aria-label', 'Close');
  x.textContent = '✕';
  dialog.appendChild(x);

  const close = () => {
    if (history.state?.viewer) history.back(); // popstate below closes it
    else if (dialog.open) dialog.close();
  };
  x.addEventListener('click', close);
  dialog.querySelectorAll('.v-close').forEach((b) => b.addEventListener('click', close));

  addEventListener('popstate', () => { if (dialog.open) dialog.close(); });
  // Esc closes the dialog natively; drop the history entry we added.
  dialog.addEventListener('close', () => { if (history.state?.viewer) history.back(); });

  let x0 = 0, y0 = 0;
  dialog.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  dialog.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - x0;
    const dy = e.changedTouches[0].clientY - y0;
    if (dy > 70 && dy > Math.abs(dx) * 1.4) close();
    else if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
  });

  return {
    open() {
      if (!dialog.open) dialog.showModal();
      dialog.focus({ preventScroll: true });
      if (!history.state?.viewer) history.pushState({ ...(history.state || {}), viewer: true }, '');
    },
    close,
  };
}
