/*
 * The page for an address that isn't there (lost.css says what it is and how a page is laid out): the
 * address the reader asked for, a way back when they came from one of these pages, and the figure.
 */

/*
 * The address that was asked for, in #address, and Go back (#back) when the reader came from a page of
 * the same site, where back still leads somewhere they know.
 */
(() => {
  const address = document.getElementById('address');
  if (address) {
    // A malformed escape in the address (a lone %) cannot be decoded, and is then shown as it came.
    let path = location.pathname;
    try { path = decodeURI(path); } catch (malformed) {}
    address.textContent = location.host + path;
  }
  const back = document.getElementById('back');
  if (back && history.length > 1 && document.referrer.startsWith(location.origin)) {
    back.hidden = false;
    back.addEventListener('click', () => history.back());
  }
})();

/*
 * The plot: "404" set in a heavy sans on a scratch canvas, read back on a grid, and each lit cell drawn as a
 * point between two axes. One more point, the reader, sits apart at the top right. It is drawn once and
 * holds still; the first time, the points come in from left to right as a plot is drawn, by fading, and
 * with reduced motion they are simply there.
 */
(() => {
  const canvas = document.getElementById('plot');
  if (!canvas) return;
  const context = canvas.getContext('2d');
  const held = document.createElement('i');
  held.className = 'inks';
  canvas.after(held);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const FACE = '"Helvetica Neue", Helvetica, Arial, sans-serif';
  let dots = [], you = null, axes = null, width = 0, height = 0, step = 0, inks = {}, shown = 1;

  /** The page's colors as the theme shows them now, read through the hidden element's computed style. */
  function readInks() {
    const style = getComputedStyle(held);
    inks = {dot: style.color, you: style.borderTopColor, label: style.outlineColor, axis: style.backgroundColor};
  }

  function lay() {
    width = canvas.clientWidth; height = canvas.clientHeight;
    const ratio = devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);

    // The axes, set in from the left and bottom; the points live in the box they open.
    axes = {left: 1.5, bottom: height - 1.5, top: 4, right: width - 4};
    const box = {left: axes.left + 14, right: axes.right - 4, top: axes.top + 8, bottom: axes.bottom - 14};

    // The number is measured on a scratch canvas in CSS pixels, then sampled every step pixels.
    const scratch = document.createElement('canvas');
    scratch.width = Math.ceil(width); scratch.height = Math.ceil(height);
    const ink = scratch.getContext('2d', {willReadFrequently: true});
    const size = (box.bottom - box.top) * 1.08;
    ink.font = `800 ${size}px ${FACE}`;
    ink.textBaseline = 'middle'; ink.textAlign = 'center';
    const numberWidth = ink.measureText('404').width;
    // The number sits left of center, to leave the reader's point room on its right.
    const center = box.left + (box.right - box.left) * .42;
    const middle = (box.top + box.bottom) / 2;
    ink.fillText('404', center, middle + size * .04);
    step = Math.max(6, Math.round((box.bottom - box.top) / 22));
    const pixels = ink.getImageData(0, 0, scratch.width, scratch.height).data;
    dots = [];
    for (let y = box.top + step / 2; y < box.bottom; y += step) {
      for (let x = box.left + step / 2; x < box.right; x += step) {
        if (pixels[(Math.floor(y) * scratch.width + Math.floor(x)) * 4 + 3] < 128) continue;
        // Each point is nudged off the grid and given its own strength, from a seed, as measured points
        // scatter a little: on a perfect grid it read as a display, not a plot.
        const seed = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453 % 1);
        const angle = seed * 6.283, off = step * .14;
        dots.push({x: x + Math.cos(angle) * off, y: y + Math.sin(angle) * off, r: step * (.3 + seed * .1), a: .62 + seed * .38});
      }
    }
    const right = center + numberWidth / 2;
    you = {x: right + (box.right - right) * .55, y: box.top + (box.bottom - box.top) * .12, r: Math.max(4.5, step * .55)};
  }

  function draw() {
    context.clearRect(0, 0, width, height);

    // Two axes and their ticks, hairlines in the page's rule color, as a paper's figure draws them.
    context.strokeStyle = inks.axis; context.lineWidth = 1;
    context.beginPath();
    context.moveTo(axes.left, axes.top); context.lineTo(axes.left, axes.bottom); context.lineTo(axes.right, axes.bottom);
    for (let i = 1; i <= 4; i++) {
      const x = axes.left + (axes.right - axes.left) * i / 5, y = axes.bottom - (axes.bottom - axes.top) * i / 5;
      context.moveTo(x, axes.bottom); context.lineTo(x, axes.bottom - 5);
      context.moveTo(axes.left, y); context.lineTo(axes.left + 5, y);
    }
    context.stroke();

    // The points, shown up to the share of the width the drawing has reached; the edge ends a fade past
    // the right, so the last points arrive whole.
    const edge = (width + 40) * shown;
    context.fillStyle = inks.dot;
    for (const dot of dots) {
      const coming = Math.min(1, Math.max(0, (edge - dot.x) / 40));
      if (!coming) continue;
      context.globalAlpha = dot.a * coming;
      context.beginPath(); context.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2); context.fill();
    }
    context.globalAlpha = Math.min(1, Math.max(0, (edge - you.x) / 40));
    context.fillStyle = inks.you;
    context.beginPath(); context.arc(you.x, you.y, you.r, 0, Math.PI * 2); context.fill();
    context.fillStyle = inks.label;
    context.font = `500 13px ${FACE}`;
    context.textAlign = 'center'; context.textBaseline = 'top';
    context.fillText('you', you.x, you.y + you.r + 6);
    context.globalAlpha = 1;
  }

  /** The first drawing, left to right over a little under a second. */
  function plot() {
    if (still.matches) { shown = 1; draw(); return; }
    const began = performance.now(), length = 900;
    const frame = now => {
      const t = Math.min(1, (now - began) / length);
      shown = 1 - (1 - t) ** 3;
      draw();
      if (t < 1) requestAnimationFrame(frame);
    };
    shown = 0;
    requestAnimationFrame(frame);
  }

  // The colors follow the theme switch and the system's theme; the layout follows the width.
  const recolor = () => { readInks(); draw(); };
  new MutationObserver(recolor).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', recolor);
  let resized = 0;
  addEventListener('resize', () => { clearTimeout(resized); resized = setTimeout(() => { lay(); draw(); }, 100); });

  readInks(); lay(); plot();
})();
