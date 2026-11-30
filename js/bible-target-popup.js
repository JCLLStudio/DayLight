(() => {
  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = '../css/bible-reader.css?v=9';
  document.head.append(stylesheet);
  const parallelView = document.getElementById('parallelView');
  if (parallelView) {
    const alignParallelRows = () => {
      const columns = [...parallelView.querySelectorAll(':scope > .parallel-column')];
      if (columns.length !== 2) return;
      const [left, right] = columns;
      const leftHeading = left.querySelector('h2');
      const rightHeading = right.querySelector('h2');
      const leftVerses = [...left.querySelectorAll('.parallel-verse')];
      const rightVerses = [...right.querySelectorAll('.parallel-verse')];
      if (!leftHeading || !rightHeading || !leftVerses.length || !rightVerses.length) return;
      const leftCard = document.createElement('section');
      const rightCard = document.createElement('section');
      leftCard.className = 'parallel-translation-card';
      rightCard.className = 'parallel-translation-card';
      leftCard.append(leftHeading, ...leftVerses);
      rightCard.append(rightHeading, ...rightVerses);
      parallelView.replaceChildren(leftCard, rightCard);

      const syncRowHeights = () => {
        leftHeading.style.minHeight = '';
        rightHeading.style.minHeight = '';
        const headingHeight = Math.ceil(Math.max(leftHeading.getBoundingClientRect().height, rightHeading.getBoundingClientRect().height));
        leftHeading.style.minHeight = `${headingHeight}px`;
        rightHeading.style.minHeight = `${headingHeight}px`;
        const leftRows = [...leftCard.querySelectorAll('.parallel-verse')];
        const rightRows = [...rightCard.querySelectorAll('.parallel-verse')];
        for (let index = 0; index < Math.max(leftRows.length, rightRows.length); index += 1) {
          const leftRow = leftRows[index];
          const rightRow = rightRows[index];
          if (!leftRow || !rightRow) continue;
          leftRow.style.minHeight = '';
          rightRow.style.minHeight = '';
          const sharedHeight = Math.ceil(Math.max(leftRow.getBoundingClientRect().height, rightRow.getBoundingClientRect().height));
          leftRow.style.minHeight = `${sharedHeight}px`;
          rightRow.style.minHeight = `${sharedHeight}px`;
        }
      };
      syncRowHeights();
      if (parallelView._rowResizeObserver) parallelView._rowResizeObserver.disconnect();
      parallelView._rowResizeObserver = new ResizeObserver(syncRowHeights);
      parallelView._rowResizeObserver.observe(leftCard);
      parallelView._rowResizeObserver.observe(rightCard);
    };
    new MutationObserver(alignParallelRows).observe(parallelView, { childList: true, subtree: true });
  }
  const popup = document.getElementById('targetVersePopup');
  const backdrop = document.getElementById('targetVerseBackdrop');
  const params = new URL(location.href).searchParams;
  const verse = params.get('verse');
  if (!popup || !backdrop || !verse) return;

  const close = () => {
    popup.hidden = true;
    backdrop.hidden = true;
    document.querySelector('#chapterView .verse-target-origin')?.classList.remove('verse-target-origin');
    const nextUrl = new URL(location.href);
    nextUrl.searchParams.delete('verse');
    history.replaceState(null, '', nextUrl);
  };
  const open = () => {
    const row = document.getElementById(`verse-${verse}`);
    if (!row) return false;
    document.getElementById('targetVerseReference').textContent = `${params.get('book') || ''} ${params.get('chapter') || ''}:${verse}`;
    document.getElementById('targetVerseText').textContent = row.querySelector('p')?.textContent || '';
    row.classList.add('verse-target-origin');
    row.scrollIntoView({ block: 'center' });
    popup.hidden = false;
    backdrop.hidden = false;
    return true;
  };

  document.getElementById('closeTargetVersePopup')?.addEventListener('click', close);
  backdrop.addEventListener('click', close);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !popup.hidden) close();
  });
  if (!open()) {
    let attempts = 0;
    const retry = window.setInterval(() => {
      attempts += 1;
      if (open() || attempts >= 50) window.clearInterval(retry);
    }, 100);
  }
})();
