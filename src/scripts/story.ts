import { MOST, oysters } from '../lib/oysters';
import { createPlate, type Plate } from '../lib/plate';
import { euros } from '../text';

const story = document.querySelector<HTMLElement>('.story')!;
const stage = document.querySelector<HTMLElement>('.stage')!;
const canvas = stage.querySelector('canvas')!;
const captions = [...stage.querySelectorAll<HTMLElement>('.caption')];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const wide = matchMedia('(min-width: 38rem) and (min-aspect-ratio: 1/1)');
const LAST = captions.length - 1;
let redraw = () => {};

let plate: Plate | undefined;
try {
  plate = createPlate(canvas);
} catch {
  // Without WebGL the page stays a plain list.
}

// The visitor's plate. It stays until the tab closes.
const KEY = 'plate';
const counts = oysters.map(() => 0);
try {
  const saved: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? '[]');
  if (Array.isArray(saved))
    counts.forEach((_, i) => {
      const count = Math.trunc(Number(saved[i]));
      counts[i] = Math.min(MOST, Math.max(0, count || 0));
    });
} catch {
  // Some browsers don't let a page keep anything.
}

const steppers = [...document.querySelectorAll<HTMLElement>('.stepper')];
const end = document.querySelector<HTMLElement>('.end')!;
const sum = end.querySelector<HTMLElement>('.sum')!;
const list = end.querySelector<HTMLElement>('.list')!;
const all = end.querySelector<HTMLButtonElement>('.all')!;
const clear = end.querySelector<HTMLButtonElement>('.clear')!;
const badge = document.querySelector<HTMLElement>('.badge')!;

function count() {
  const total = counts.reduce((a, b) => a + b, 0);
  const cost = counts.reduce((all, n, i) => all + n * oysters[i].price, 0);
  const { none, one, many } = end.dataset;
  const words = `${total} ${total === 1 ? one : many}, ${euros(document.documentElement.lang, cost)}`;
  steppers.forEach((stepper, i) => {
    stepper.querySelector('output')!.textContent = String(counts[i]);
    const [less, more] = stepper.querySelectorAll('button');
    less.disabled = !counts[i];
    more.disabled = counts[i] === MOST;
  });
  sum.textContent = total ? words : none!;
  list.textContent = counts.every((n) => n === 1)
    ? all.textContent
    : counts
        .flatMap((n, i) => (n ? `${n}\u00a0×\u00a0${oysters[i].name}` : []))
        .join(', ');
  all.hidden = !!total;
  clear.hidden = !total;
  badge.hidden = !total;
  badge.textContent = words;
  plate?.order(counts);
  redraw();
}

const change = (next: (n: number, i: number) => number) => {
  counts.forEach((n, i) => (counts[i] = next(n, i)));
  try {
    sessionStorage.setItem(KEY, JSON.stringify(counts));
  } catch {
    // It still works until the page closes.
  }
  count();
};
steppers.forEach((stepper, i) =>
  stepper
    .querySelectorAll('button')
    .forEach((button, more) =>
      button.addEventListener('click', () =>
        change((n, j) =>
          i === j ? Math.min(MOST, Math.max(0, n + (more ? 1 : -1))) : n,
        ),
      ),
    ),
);
all.addEventListener('click', () => {
  change(() => 1);
  clear.focus({ preventScroll: true });
});
clear.addEventListener('click', () => {
  change(() => 0);
  all.focus({ preventScroll: true });
});

// The plate under the sign
const surprise = document.querySelector<HTMLElement>('.surprise')!;
const cover = surprise.querySelector<HTMLButtonElement>('.cover')!;
cover.hidden = false;
surprise.classList.add('closed');
cover.addEventListener('click', () => {
  surprise.classList.remove('closed');
  cover.disabled = true;
  surprise.querySelector<HTMLElement>('.dish')!.focus({ preventScroll: true });
});

// The bubbles rise only while they are on the screen
const video = document.querySelector<HTMLVideoElement>('.glass video')!;
const play = document.querySelector<HTMLButtonElement>('.play')!;
let stopped = calm.matches;
const bubble = (visible: boolean) => {
  if (visible && !stopped) video.play().catch(() => {});
  else video.pause();
};
for (const name of ['play', 'pause'])
  video.addEventListener(name, () =>
    play.setAttribute('aria-pressed', String(!video.paused)),
  );
play.addEventListener('click', () => {
  stopped = !video.paused;
  bubble(true);
});
new IntersectionObserver(([entry]) => bubble(entry.isIntersecting), {
  threshold: 0.2,
}).observe(video);

if (plate) start(plate);
count();

function start(plate: Plate) {
  document.documentElement.classList.add('live');

  let p = 0;
  let turn = 0;
  let spin = 0;
  let before = 0;
  let waiting = false;
  let shown = -1;
  let seen = true;
  let held: { x: number; spin: number; id: number } | undefined;

  const way = () => story.offsetHeight - stage.offsetHeight;
  const goal = () => {
    const { top } = story.getBoundingClientRect();
    return Math.min(1, Math.max(0, -top / way())) * LAST;
  };

  const show = () => {
    const near = Math.round(p);
    const now = Math.abs(p - near) < 0.36 ? near : -1;
    if (now === shown) return;
    shown = now;
    captions.forEach((caption, i) => caption.classList.toggle('on', i === now));
    // The last caption says the same
    badge.classList.toggle('off', now === LAST);
  };

  const frame = (time: number) => {
    waiting = false;
    const seconds = Math.min(0.05, (time - (before || time)) / 1000);
    before = time;
    const to = goal();
    const left = to - p;
    p =
      calm.matches || Math.abs(left) < 0.0008
        ? to
        : p + left * Math.min(1, seconds * 6);
    if (!held) spin *= Math.exp(-seconds * 3);
    if (!held && Math.abs(spin) < 0.002) spin = 0;
    turn += (spin - turn) * (calm.matches ? 1 : Math.min(1, seconds * 12));
    if (Math.abs(spin - turn) < 0.001) turn = spin;

    show();
    const moving = plate.draw(p, turn, seconds, calm.matches);
    if (seen && (moving || p !== to || turn !== spin || spin)) redraw();
    else before = 0;
  };
  // Pictures are drawn only when something changes.
  redraw = () => {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(frame);
  };

  const fit = () => {
    const area = wide.matches
      ? { x: 0.7, y: 0.52, width: 0.6, height: 0.98 }
      : { x: 0.5, y: 0.34, width: 1, height: 0.56 };
    plate.resize(stage.clientWidth, stage.clientHeight, area);
    redraw();
  };
  new ResizeObserver(fit).observe(stage);
  wide.addEventListener('change', fit);
  addEventListener('scroll', redraw, { passive: true });
  new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    if (seen) redraw();
  }).observe(stage);
  p = goal();

  // With the keyboard, a caption comes into view when something in it does
  captions.forEach((caption, i) =>
    caption.addEventListener('focusin', () => {
      if (Math.round(goal()) === i) return;
      scrollTo({ top: story.offsetTop + (i / LAST) * way() });
    }),
  );

  // Turn the plate by dragging. It turns back when it is let go.
  canvas.addEventListener('pointerdown', (event) => {
    held = { x: event.clientX, spin, id: event.pointerId };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (held?.id !== event.pointerId) return;
    const next = held.spin + (event.clientX - held.x) * 0.005;
    spin = Math.min(1.2, Math.max(-1.2, next));
    redraw();
  });
  const release = (event: PointerEvent) => {
    if (held?.id !== event.pointerId) return;
    held = undefined;
    redraw();
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
}
