/**
 * The readout on the Investing figures (ReturnsGrid.astro, Holdings.astro,
 * and /preview's): point at a month or a purchase with a mouse or pen, or
 * tap it, and its figure shows above it with what it is. One set of
 * listeners for the page; each figure makes its readout the first time one
 * is needed. Everything a readout says is printed on the page as well, in
 * the figure, under it, or in its other view, so the page loses nothing
 * when this does not run.
 *
 * A figure that moves, as the account cards do (accounts.ts), carries
 * `data-inv-tips` only while it stands still, and puts its readout up and
 * away itself at either end of that. What in a figure is marked
 * `data-tips-beside` a readout on its line stands beside, where there is
 * room to: a card's name, and its arrow.
 */
const MARK = '[data-inv-tips] [data-tip]';
/** The readout's gap from its mark, as investing.css sets it. */
const GAP = 8;
/** Room kept clear at the window's top, where the redesign's menu floats. */
const TOP_CLEAR = 88;
/** And between a readout and what it stands beside. */
const BESIDE = 14;

let shown: HTMLElement | null = null;
/** The readout that is up, and where on the screen its mark was when it came up. */
let up: HTMLElement | null = null;
let upAt = 0;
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

export function hideReadout() {
  if (!shown) return;
  shown.classList.remove('is-tipped');
  if (up) up.hidden = true;
  shown = up = null;
}

export function showReadout(mark: HTMLElement) {
  const figure = mark.closest<HTMLElement>('[data-inv-tips]');
  if (!figure) return;
  hideReadout();
  const tip = readout(figure);
  const [value, label] = Array.from(tip.children) as HTMLElement[];
  value.textContent = mark.dataset.tip ?? '';
  fill(label, mark.dataset.tip2 ?? '');
  tip.hidden = false;
  const box = figure.getBoundingClientRect();
  const at = mark.getBoundingClientRect();
  // Above it, unless a long readout would run up under the menu at the
  // window's top and there is more room under the mark.
  const above = at.top - TOP_CLEAR;
  const tall = tip.offsetHeight + GAP;
  const under = tall > above && innerHeight - at.bottom > above;
  tip.classList.toggle('inv-tip--under', under);
  tip.style.top = `${(under ? at.bottom : at.top) - box.top}px`;
  // Centred over the mark, but never past the figure's sides.
  let from = 0;
  let to = box.width;
  for (const part of under ? [] : figure.querySelectorAll('[data-tips-beside]')) {
    const r = part.getBoundingClientRect();
    if (r.bottom <= at.top - tall) continue;
    if (r.left + r.right < box.left + box.right) from = r.right - box.left + BESIDE;
    else to = r.left - box.left - BESIDE;
  }
  const wide = tip.offsetWidth;
  if (to - from < wide) [from, to] = [0, box.width];
  const x = at.left + at.width / 2 - box.left;
  tip.style.left = `${Math.min(Math.max(x, from + wide / 2), Math.max(from + wide / 2, to - wide / 2))}px`;
  mark.classList.add('is-tipped');
  shown = mark;
  up = tip;
  upAt = at.top;
}

document.addEventListener('pointerdown', (event) => {
  lastPointer = event.pointerType;
});

document.addEventListener('pointerover', (event) => {
  if (event.pointerType === 'touch') return;
  const mark = (event.target as Element).closest<HTMLElement>(MARK);
  if (mark && mark !== shown) showReadout(mark);
});

document.addEventListener('pointerout', (event) => {
  if (event.pointerType === 'touch' || !shown) return;
  const to = event.relatedTarget as Node | null;
  if (!to || !shown.contains(to)) hideReadout();
});

// A tap shows a mark's readout until the next tap; a click with a mouse
// leaves the hover's alone.
document.addEventListener('click', (event) => {
  if (lastPointer !== 'touch') return;
  const mark = (event.target as Element).closest<HTMLElement>(MARK);
  if (mark && mark !== shown) showReadout(mark);
  else hideReadout();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') hideReadout();
});

// A scroll takes the mark from under the pointer. Not every scroll event is
// one: ScrollTrigger.refresh() tells of a scroll that went nowhere, and would
// take the readout from a mark still pointed at.
addEventListener(
  'scroll',
  () => {
    if (shown && Math.abs(shown.getBoundingClientRect().top - upAt) >= 1) hideReadout();
  },
  { passive: true },
);
