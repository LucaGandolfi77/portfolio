// Each strip starts on the old column and settles on the exact new column.
export async function roll(board, slot, paint, symbols, clock, stop, locked) {
  if (clock.instant() || !board.animate) return paint(symbols);
  const { rows, cols } = slot;
  const cells = [...board.children];
  const old = cells.map(cell => cell.cloneNode(true));
  paint(symbols);
  const gap = parseFloat(getComputedStyle(board).rowGap);
  const strips = [];
  for (let col=0; col<cols; col++) {
    const strip = document.createElement('div');
    strip.className = 'rolling-strip';
    strip.setAttribute('aria-hidden','true');
    strip.style.gridColumn = (col+1)+' / span 1';
    strip.style.setProperty('--gap', gap+'px');
    for (let row=0; row<rows; row++) {
      const i = row*cols+col;
      strip.append(cells[i].cloneNode(true));
      cells[i].style.visibility = 'hidden';
    }
    for (let row=0; row<rows; row++) strip.append(old[row*cols+col]);
    strips.push(strip);
  }
  board.append(...strips);
  for (const i of locked) cells[i].classList.add('pinned');
  try {
    await Promise.all(strips.map(async (strip,col) => {
      const distance = 'calc(-100% - ' + gap + 'px)';
      await clock.play(strip, [
        {transform:'translateY('+distance+')',easing:'ease-out'},
        {offset:.08,transform:'translateY(calc(-102% - '+gap+'px))',easing:'cubic-bezier(.36,0,.24,1)'},
        {offset:.84,transform:'translateY(2.2%)',easing:'ease-in-out'},
        {offset:.93,transform:'translateY(-.6%)'},
        {transform:'none'}
      ], 740 + col*64, col*18);
      strip.remove();
      for (let row=0; row<rows; row++) cells[row*cols+col].style.visibility = '';
      if (!clock.instant()) stop(col);
    }));
  } finally {
    for (const strip of strips) strip.remove();
    for (const cell of cells) { cell.style.visibility = ''; cell.classList.remove('pinned'); }
  }
}

export async function cascade(board, slot, paint, result, step, clock) {
  const snapshot = result.cascadeBoards[step];
  if (clock.instant()) return paint(snapshot);
  const cells = [...board.children];
  await Promise.all(result.removals[step].map(i => clock.play(cells[i], [
    {transform:'none'}, {offset:.4,transform:'scale(1.05)',opacity:1},
    {transform:'scale(.42)',opacity:0}
  ], 245)));
  paint(snapshot);
  if (clock.instant()) return;
  const {cols} = slot;
  const gravity = result.gravityNames[step];
  const horizontal = gravity === 'left' || gravity === 'right';
  const sign = gravity === 'up' || gravity === 'left' ? 1 : -1;
  const gap = parseFloat(getComputedStyle(board).rowGap);
  const pitch = (horizontal ? cells[0].offsetWidth : cells[0].offsetHeight) + gap;
  const translate = n => 'translate' + (horizontal?'X':'Y') + '('+n+'px)';
  await Promise.all(result.cascadeOrigins[step].map((source,i) => {
    if (source===i) return;
    const steps = source===null ? sign : (source-i)/(horizontal?1:cols);
    const distance = Math.abs(steps);
    return clock.play(cells[i], [
      {transform:translate(steps*pitch),opacity:source===null?0:1,easing:'ease-in'},
      {offset:.73,transform:translate(-sign*Math.min(6,distance*2)),opacity:1,easing:'ease-out'},
      {offset:.89,transform:translate(sign*1.5)},
      {transform:'none'}
    ], 235+Math.sqrt(distance)*65);
  }));
}
