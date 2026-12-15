/**
 * The readout on the Investing figures (ReturnsGrid.astro, Holdings.astro,
 * and /preview's): point at a month or a purchase with a mouse or pen, or
 * tap it, and its figure shows above it with what it is. One set of
 * listeners for the page; each figure makes its readout the first time one
 * is needed. Everything a readout says is printed on the page as well, in
 * the figure, under it, or in its other view, so the page loses nothing
 * when this does not run.
 */
const MARK = '[data-inv-tips] [data-tip]';
/** The readout's gap from its mark, as investing.css sets it. */
const GAP = 8;
/** Room kept clear at the window's top, where /preview's menu floats. */
const TOP_CLEAR = 88;

let shown: HTMLElement | null = null;
let lastPointer = 'mouse';

function readout(figure: HTMLElement): HTMLElement {
  let tip = figure.querySelector<HTMLElement>(':scope > .inv-tip');
  if (!tip) {
    tip = document.createElement('div');
    tip.className = 'inv-tip';
    tip.hidden = true;
    tip.setAttribute('aria-hidden', 'true');
    tip.append(document.createElement('strong'), document.createElement('span'));
    figure.append(tip);
  }
  return tip;
}

/**
 * The readout's second line: plain words, or, where its lines are cut into
 * cells by tabs (a purchase a line), rows whose cells line up, the first
 * to the left and the figures after it to the right.
 */
function fill(label: HTMLElement, text: string) {
  const rows = text.includes('\t') ? text.split('\n').map((line) => line.split('\t')) : null;
  label.classList.toggle('inv-tip-rows', Boolean(rows));
  if (!rows) {
    label.textContent = text;
    return;
  }
  const cols = Math.max(...rows.map((row) => row.length));
  label.style.setProperty('--inv-tip-cols', String(cols));
  label.replaceChildren(
    ...rows.flatMap((row) =>
      Array.from({ length: cols }, (_, i) => {
        const cell = document.createElement('span');
        cell.textContent = row[i] ?? '';
        if (i === 0) cell.className = 'inv-tip-first';
        return cell;
      }),
    ),
  );
}

function hide() {
  if (!shown) return;
  shown.classList.remove('is-tipped');
  const tip = shown.closest('[data-inv-tips]')?.querySelector<HTMLElement>(':scope > .inv-tip');
  if (tip) tip.hidden = true;
  shown = null;
}

function show(mark: HTMLElement) {
  const figure = mark.closest<HTMLElement>('[data-inv-tips]');
  if (!figure) return;
  hide();
  const tip = readout(figure);
  const [value, label] = Array.from(tip.children) as HTMLElement[];
  value.textContent = mark.dataset.tip ?? '';
  fill(label, mark.dataset.tip2 ?? '');
  tip.hidden = false;
  const box = figure.getBoundingClientRect();
  const at = mark.getBoundingClientRect();
  // Centred over the mark, but never past the figure's sides.
  const half = tip.offsetWidth / 2;
  const x = at.left + at.width / 2 - box.left;
  tip.style.left = `${Math.min(Math.max(x, half), Math.max(half, box.width - half))}px`;
  // Above it, unless a long readout would run up under the menu at the
  // window's top and there is more room under the mark.
  const above = at.top - TOP_CLEAR;
  const under = tip.offsetHeight + GAP > above && innerHeight - at.bottom > above;
  tip.classList.toggle('inv-tip--under', under);
  tip.style.top = `${(under ? at.bottom : at.top) - box.top}px`;
  mark.classList.add('is-tipped');
  shown = mark;
}

document.addEventListener('pointerdown', (event) => {
  lastPointer = event.pointerType;
});

document.addEventListener('pointerover', (event) => {
  if (event.pointerType === 'touch') return;
  const mark = (event.target as Element).closest<HTMLElement>(MARK);
  if (mark && mark !== shown) show(mark);
});

document.addEventListener('pointerout', (event) => {
  if (event.pointerType === 'touch' || !shown) return;
  const to = event.relatedTarget as Node | null;
  if (!to || !shown.contains(to)) hide();
});

// A tap shows a mark's readout until the next tap; a click with a mouse
// leaves the hover's alone.
document.addEventListener('click', (event) => {
  if (lastPointer !== 'touch') return;
  const mark = (event.target as Element).closest<HTMLElement>(MARK);
  if (mark && mark !== shown) show(mark);
  else hide();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') hide();
});

addEventListener('scroll', hide, { passive: true });
