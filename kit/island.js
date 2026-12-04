/*
 * The bar at the top of every page is an island, and an island changes size by growing or shrinking,
 * never by jumping. Leaving a page it says how big it was; the next page of the same site, the
 * front page, the statistics or the wiki, opens its own island at that size and springs to its
 * own. Only what the new island holds that the old one did not fades in as it does: the
 * links and the theme switch that are the same on both stay where the eye left them. The wiki does
 * the same between its pages, where only the page's name in the island is written again.
 *
 * The size it springs to is taken once the page's fonts are in: measured before, the brand's own
 * letters (a web font) widened it once the morph was over, a jump at the end.
 *
 * A capsule behind one of its links marks the page or the section being read, and slides from link to
 * link as the reader moves on (Mark, below). The site's name is never marked.
 *
 * A view transition would do this in some browsers and not others, and one across pages was dropped
 * by Chrome whenever the new page had work to do before it first drew, which the wiki always has.
 * This is the same everywhere, and with reduced motion it does nothing.
 */
const Island = (() => {
  const KEY = 'zypec-island';
  const bar = () => document.querySelector('body > header');
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  /**
   * A spring as Apple's designers describe one: its response, about how long it takes in seconds, and
   * its damping, how much it gives (1 not at all, less a little more). Given what is left of the way at
   * the start, it says how much of it is gone at any moment (past 1 while it overshoots) and how long it
   * takes to settle. Everything the island does moves on one of these, so it can be thrown past where it
   * is going and come back, as a drop does, rather than run along a fixed curve.
   */
  /**
   * How what is new in the island comes into it, as the Dynamic Island's contents do: a little small and
   * out of a soft blur, growing to its size as it clears. Only inside the island, where it is Apple's own
   * motion for a shape that changes what it holds; the pages' own words simply fade in (see the README).
   */
  const ARRIVING = [{opacity: 0, filter: 'blur(4px)', transform: 'scale(.86)'}, {opacity: 1, filter: 'blur(0)', transform: 'none'}];

  function spring(response, damping) {
    const w0 = 2 * Math.PI / response, decay = damping * w0, wd = w0 * Math.sqrt(1 - damping * damping);
    return {
      at: t => 1 + Math.exp(-decay * t) * (-Math.cos(wd * t) - decay / wd * Math.sin(wd * t)),
      duration: Math.log(1000) / decay,
    };
  }

  /**
   * What one part of the island says, to tell a part that changed from one that did not. The theme
   * switch is the same part on every page whatever it says: its words are written by a script at the
   * end of the page, so read before that it looked new, waited unseen and then appeared at once.
   */
  const said = part => part.matches('#theme') ? '#theme' : part.textContent.trim().replace(/\s+/g, ' ');

  /**
   * The parts of the island, its links taken one by one rather than as the row holding them. The mark
   * behind the page being read is not one: it is drawn behind them, not held by the island.
   */
  function parts(island) {
    return [...island.children].filter(part => !part.matches('.islandmark'))
      .flatMap(part => part.matches('nav, .links') ? [...part.children] : [part]);
  }

  /**
   * The island's size now, what it holds and which of it is marked as the page being read, to morph
   * from after something changes it.
   */
  function measure() {
    const island = bar();
    if (!island) return null;
    // Its own size, not the one a press is swelling it to as the reader leaves.
    const box = island.getBoundingClientRect(), swollen = parseFloat(island.style.scale) || 1;
    const marked = current();
    return {width: box.width / swollen, height: box.height / swollen, held: parts(island).map(said), mark: marked ? said(marked) : null};
  }

  /**
   * Scrolled into the page, the island draws in a little; back at the top it is full size again. Set
   * before a morph measures where it is going, too: a page that opens at the top while the last one
   * was scrolled took the island's drawn-in height as its size, and grew again once the morph was over.
   */
  const scrolled = () => document.documentElement.classList.toggle('scrolled', scrollY > 24);

  /**
   * The island's two ends, the brand and the theme switch, which ride its edges while it changes size.
   */
  function ends(island) {
    const all = parts(island);
    return all.length > 1 ? [[all[0], 1], [all[all.length - 1], -1]] : [];
  }

  /** Sets an end at the island's edge while the island is {@code width} wide and what it holds {@code natural}. */
  function ride(part, side, natural, width) {
    part.classList.add('riding');
    Object.assign(part.style, {position: 'relative', left: side * (natural - width) / 2 + 'px'});
  }

  /**
   * Holds the two ends against the island's edges while it is held at the last page's size, worked out
   * from where they are rather than from how wide what the island holds is: the wiki fills its links
   * and the page's name in while it is held, and an end placed for what it held before was left off
   * the edge until the morph began. What an end is drawn over meanwhile is not shown.
   */
  function pin(island, held) {
    const box = island.getBoundingClientRect(), style = getComputedStyle(island);
    const both = ends(island);
    for (const [part, side] of both) {
      const now = parseFloat(part.style.left) || 0, at = part.getBoundingClientRect();
      const edge = side > 0 ? box.left + parseFloat(style.paddingLeft) - (at.left - now)
        : box.right - parseFloat(style.paddingRight) - (at.right - now);
      part.style.left = edge + 'px';
    }
    if (both.length < 2) return;
    const inner = [both[0][0].getBoundingClientRect().right, both[1][0].getBoundingClientRect().left];
    for (const part of parts(island)) {
      if (part === both[0][0] || part === both[1][0]) continue;
      const at = part.getBoundingClientRect();
      part.style.opacity = !held.has(said(part)) || at.left < inner[0] || at.right > inner[1] ? '0' : '';
    }
  }

  /** The ride each end is on now, so one that a later morph took over does not land it. */
  const rides = new WeakMap();

  function land(part) {
    part.classList.remove('riding');
    Object.assign(part.style, {position: '', left: ''});
  }

  /**
   * How far through a morph (on the keyframes' own scale) the island first reaches {@code width}, or 0
   * where it is that wide from the start.
   */
  function reached(width, widths, offsets) {
    if (width <= widths[0]) return 0;
    for (let at = 1; at < widths.length; at++)
      if (width <= widths[at])
        return offsets[at - 1] + (width - widths[at - 1]) / (widths[at] - widths[at - 1]) * (offsets[at] - offsets[at - 1]);
    return 1;
  }

  /**
   * The morph under way, so one that starts before it is over takes over from it rather than running
   * under it: left to finish, the first took the morphing look off the island half way through the
   * second, and the size the second was going to had been measured with the first still pulling at
   * it, so the island jumped once both were done.
   */
  let morphs = 0, running = [];

  /**
   * The parts between the two ends, set while the island morphs where they come to rest. Morphing lays
   * what the island holds out centered; at rest it is laid from the left, and on a phone, where the
   * links do not all fit and scroll inside the island, the two differ: the links were centered under
   * the growing island and jumped toward the brand once it was done.
   */
  let placed = [];

  function unplace() {
    for (const part of placed) Object.assign(part.style, {position: '', left: ''});
    placed = [];
  }

  function stop(island) {
    for (const animation of running) animation.cancel();
    running = [];
    unplace();
    island.classList.remove('morphing');
  }

  /**
   * Grows or shrinks the island from the size it was to the size it is, and fades in the
   * parts it did not hold before. The size it goes to is measured with its own transitions off, as
   * it will stand once they are over.
   */
  function morph(from) {
    const island = bar();
    if (!island || !from || still()) return null;
    const turn = ++morphs;
    stop(island);
    island.style.transition = 'none';
    scrolled();
    const to = island.getBoundingClientRect();
    island.getBoundingClientRect();
    island.style.transition = '';
    const held = new Set(from.held || []);
    const all = parts(island);
    const fresh = new Set(all.filter(part => !held.has(said(part)) && part.textContent.trim()));
    for (const part of all) part.style.opacity = '';
    const dw = to.width - from.width, dh = to.height - from.height;
    if (Math.abs(dw) < 1 && Math.abs(dh) < 1) {
      for (const part of fresh)
        running.push(part.animate(ARRIVING, {duration: 380, delay: 100, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'backwards'}));
      if (!island.style.width) for (const [part] of ends(island)) land(part);
      Mark.from(from.mark);
      return null;
    }
    // Where each end comes to rest, against where morphing lays it out at the island's final size:
    // morphing, the links are laid out whole, while at rest they scroll inside a narrow island and
    // the theme button sticks to its visible edge. The ride ends where it rests, or it rode to the end
    // of the links, past the edge, and jumped back once the morph was over.
    const endParts = ends(island).map(([part]) => part);
    const between = all.filter(part => !endParts.includes(part));
    const resting = new Map(between.map(part => [part, part.getBoundingClientRect().left]));
    const shifts = new Map();
    for (const [part, side] of ends(island)) {
      land(part);
      const rest = part.getBoundingClientRect().left;
      island.classList.add('morphing');
      ride(part, side, to.width, to.width);
      shifts.set(part, rest - part.getBoundingClientRect().left);
      island.classList.remove('morphing');
      land(part);
    }
    island.classList.add('morphing');
    for (const part of between) {
      const shift = resting.get(part) - part.getBoundingClientRect().left;
      if (Math.abs(shift) < 0.5) continue;
      Object.assign(part.style, {position: 'relative', left: shift + 'px'});
      placed.push(part);
    }
    // It moves as a drop of liquid does, on a spring with the Dynamic Island's give: it runs a little
    // past its new size and settles back. While it stretches fast it is drawn thin across, as a drop
    // keeps its volume, and fills out again as it slows, so the squeeze follows the speed of the spring
    // itself rather than a fixed moment. How far it overshoots and how thin it gets both grow with how
    // far it goes: a page's name changing in the wiki barely ripples, a jump between sites swells.
    // The spring is sampled into the keyframes, which run straight through (linear) between samples.
    const {at: gone, duration} = spring(0.5, 0.72);
    const SAMPLES = 48, offsets = [], widths = [], heights = [], speeds = [];
    const pace = t => (gone(t + 0.004) - gone(Math.max(0, t - 0.004))) / (t > 0.004 ? 0.008 : t + 0.004);
    for (let i = 0; i <= SAMPLES; i++) speeds.push(Math.abs(pace(duration * i / SAMPLES)));
    const fastest = Math.max(...speeds) || 1, squeeze = Math.min(7, Math.abs(dw) * 0.045);
    for (let i = 0; i <= SAMPLES; i++) {
      const done = i === SAMPLES ? 1 : gone(duration * i / SAMPLES);
      offsets.push(i / SAMPLES);
      widths.push(from.width + dw * done);
      heights.push(from.height + dh * done - (i === SAMPLES ? 0 : squeeze * speeds[i] / fastest));
    }
    const timing = {duration: duration * 1000, easing: 'linear'};
    const growing = island.animate(offsets.map((offset, at) => ({offset, width: widths[at] + 'px', height: heights[at] + 'px'})), timing);
    running.push(growing);
    // What the island holds stays where it ends while the island grows round it, from the middle;
    // the brand and the theme button, its two ends, ride its edges instead, so neither is cut off by
    // an edge on the way and both are where the eye expects them. They are moved by layout, as the
    // island's own size is, so both are worked out in the same frame: moved on the compositor, an end
    // ran ahead of the edge or fell behind it whenever the page had work to do.
    const both = Math.abs(dw) >= 1 ? ends(island) : [];
    if (!both.length) for (const [part] of ends(island)) land(part);
    for (const [part, side] of both) {
      const shift = shifts.get(part) || 0;
      ride(part, side, to.width, from.width);
      part.style.left = parseFloat(part.style.left) + shift + 'px';
      const riding = part.animate(offsets.map((offset, at) => ({offset, left: shift + side * (to.width - widths[at]) / 2 + 'px'})), timing);
      running.push(riding);
      rides.set(part, riding);
      riding.finished.finally(() => { if (rides.get(part) === riding) land(part); });
    }
    // An end rides over whatever lies between it and the edge while the island grows, and the glass
    // cannot blur what is inside the island itself. So nothing is drawn under an end: each part waits
    // unseen until the island is wide enough for the ends to have passed it, worked out on the same
    // keyframes as the island's width, and comes in then. What the island did not hold before arrives
    // as the Dynamic Island's contents do (ARRIVING); what it held only comes back into sight.
    const style = getComputedStyle(island), middle = to.left + to.width / 2;
    const reach = both.length < 2 || dw <= 0 ? null : [
      parseFloat(style.paddingLeft) + both[0][0].getBoundingClientRect().width,
      parseFloat(style.paddingRight) + both[1][0].getBoundingClientRect().width];
    for (const part of all) {
      if (both.some(([end]) => end === part)) {
        if (fresh.has(part))
          running.push(part.animate(ARRIVING, {duration: 380, delay: 100, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'backwards'}));
        continue;
      }
      const at = part.getBoundingClientRect();
      const clear = reach ? reached(Math.max(2 * (middle - at.left + reach[0]), 2 * (at.right - middle + reach[1])), widths, offsets) : 0;
      const start = Math.min(0.9, Math.max(clear, fresh.has(part) ? 0.17 : 0));
      if (start <= 0) continue;
      const [hidden, shown] = fresh.has(part) ? ARRIVING : [{opacity: 0}, {opacity: 1}];
      running.push(part.animate([{offset: 0, ...hidden}, {offset: start, ...hidden},
        {offset: Math.min(1, start + (fresh.has(part) ? 0.3 : 0.14)), ...shown}], timing));
    }
    Mark.follow(growing, from.mark);
    growing.finished.then(() => {
      if (turn !== morphs) return;
      unplace();
      island.classList.remove('morphing');
      running = [];
    }, () => {});
    return growing;
  }

  /** A change of the page drawn as the island morphing to fit whatever the change put in it. */
  function around(change) {
    const from = measure();
    change();
    morph(from);
  }

  /** The page's fonts, waited for no longer than a moment. */
  const fonts = () => Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(),
    new Promise(done => setTimeout(done, 500))]);

  addEventListener('pagehide', () => {
    const size = measure();
    try { if (size) sessionStorage.setItem(KEY, JSON.stringify(Object.assign(size, {at: Date.now()}))); } catch (blocked) {}
  });

  /**
   * How long the size the last page left stays worth morphing from. The wiki has a good deal to read
   * before it draws, and over a slow line it took longer than a few seconds, so its island opened at
   * its own size at once.
   */
  const FRESH = 12000;

  function leftBehind() {
    try {
      const left = JSON.parse(sessionStorage.getItem(KEY) || 'null');
      sessionStorage.removeItem(KEY);
      return left && Date.now() - left.at < FRESH ? left : null;
    } catch (blocked) {
      return null;
    }
  }

  // A page the browser kept and brings back as it was (the back button) runs none of this again, so
  // its island stood at its own size at once, the one change of page that jumped. It morphs from the
  // size of the page it comes back from like any other.
  addEventListener('pageshow', event => {
    if (!event.persisted) return;
    const left = leftBehind();
    if (left) morph(left);
    else Mark.place(true);
  });

  /**
   * The page being read, marked by a soft capsule behind its link in the island: the link of the
   * section scrolled to, the link marked {@code on} on a page of its own, or what the page names with
   * {@link Island.mark} (the wiki, whose pages are not sections). Moving to another page or section it
   * slides from the link it was behind to the new one, and coming from another page it starts behind
   * the link that page had marked, if this island has it.
   *
   * The site's name, at the island's left end, is never marked: at the top of a front page, where no
   * section is being read yet, the capsule is not drawn at all. Marked, the name read as one more
   * link, and the capsule leapt the length of the island the moment the page was scrolled.
   */
  let named = undefined;

  /** The site's name, the island's first part. */
  const brand = island => parts(island)[0];

  const page = path => path.replace(/index\.html$/, '');

  function same(link) {
    const url = new URL(link.href, location.href);
    return url.origin === location.origin && page(url.pathname) === page(location.pathname) ? url : null;
  }

  function current() {
    const island = bar();
    if (!island) return null;
    if (named !== undefined) return named;
    const links = [...island.querySelectorAll('a[href]')].filter(link => link !== brand(island));
    const atFoot = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    let read = null, top = -Infinity;
    for (const link of links) {
      const url = same(link);
      if (!url || !url.hash) continue;
      const section = document.getElementById(decodeURIComponent(url.hash.slice(1)));
      if (!section) continue;
      const at = section.getBoundingClientRect().top;
      if ((at <= innerHeight * 0.35 || (atFoot && at < innerHeight)) && at > top) { read = link; top = at; }
    }
    if (read) return read;
    const on = island.querySelector('a.on, a[aria-current="page"]');
    if (on) return on;
    return links.find(link => { const url = same(link); return url && !url.hash; }) || null;
  }

  const Mark = (() => {
    let mark = null, shown = null, following = false, follows = 0;

    function element() {
      const island = bar();
      if (!island) return null;
      if (!mark || !mark.isConnected) {
        mark = document.createElement('span');
        mark.className = 'islandmark';
        mark.setAttribute('aria-hidden', 'true');
        island.prepend(mark);
      }
      return mark;
    }

    /**
     * The capsule a part is marked by, in the island's own frame: a link's own pill, the name widened to
     * one by no more than half the space between it and the next part, so the two never touch. Its
     * height is placed as a share of the island's, so it stays centered on the part while the island
     * draws in, and on its own row where a phone lays the island out in two.
     */
    function box(part) {
      const island = bar(), at = part.getBoundingClientRect(), frame = island.getBoundingClientRect();
      if (!at.width) return null;
      // Measured on screen but drawn inside the island, which swells a little while it is pressed.
      const k = frame.width / (island.offsetWidth || frame.width) || 1;
      const sized = [...island.querySelectorAll('nav a, .links a, #theme')].find(one => one.getBoundingClientRect().height);
      const height = Math.max(at.height, sized ? sized.getBoundingClientRect().height : 40) / k;
      const gap = parseFloat(getComputedStyle(island).columnGap) || 24;
      const pad = part.matches('nav a, .links a') ? 0 : Math.min(12, gap / 2);
      return {left: (at.left - frame.left) / k - pad, width: at.width / k + 2 * pad, height,
        middle: (at.top - frame.top + at.height / 2) / frame.height * 100};
    }

    /*
     * The capsule moves as a drop does, on a spring of its own run here frame by frame: where it is (now),
     * where it is going (goal) and how fast its left edge and its width are moving. While it travels it
     * is stretched along the way it goes and drawn thin across, more the faster it goes, filling out as
     * it slows; it can be sent somewhere new at any moment and turns there from where it is, at the speed
     * it has. Pressed (lift) it swells a little and darkens, as the glass of a tab bar rises under a thumb,
     * and dragged it keeps up with the finger on a stiffer spring.
     *
     * The island answers a press too (sway): it grows a little on a livelier spring and lights up from
     * where it was touched, and pulled past its last link it gives way a little in that direction (shove),
     * as a drop held at one end does.
     */
    const springOf = (response, damping) => [(2 * Math.PI / response) ** 2, 4 * Math.PI * damping / response];
    const LOOSE = springOf(0.42, 0.7), TIGHT = springOf(0.2, 0.86), SWAY = springOf(0.34, 0.58);
    let now = null, goal = null, speed = {x: 0, w: 0}, lift = 0, lifted = false, dragging = false;
    let sway = 0, swayed = 0, pressing = false, shove = 0, shoved = 0, pushed = 0, ticking = 0, then = 0;

    function render() {
      const island = bar(), capsule = element();
      if (capsule && now) {
        const fast = Math.abs(speed.x) + Math.abs(speed.w) * .5;
        const stretch = Math.min(now.w * .45, fast * .028), thin = Math.min(.24, fast * .00012);
        const w = now.w + stretch + lift * 8, h = now.h * (1 - thin) + lift * 5;
        Object.assign(capsule.style, {width: w + 'px', height: h + 'px', top: now.middle + '%', marginTop: -h / 2 + 'px',
          transform: `translateX(${now.x - (w - now.w) / 2}px)`});
      }
      if (!island) return;
      const calm = Math.abs(sway) < .001 && Math.abs(shove) < .05;
      island.style.scale = calm ? '' : String(1 + sway * .022);
      island.style.translate = calm ? '' : `${shove}px 0`;
      island.style.setProperty('--press', Math.max(0, Math.min(1, sway)).toFixed(3));
    }

    /** One step of a spring from {@code value} toward {@code to}: the new value and speed. */
    function step([stiff, drag], value, velocity, to, dt) {
      velocity += (-stiff * (value - to) - drag * velocity) * dt;
      return [value + velocity * dt, velocity];
    }

    function tick(time) {
      const dt = then ? Math.min(1 / 30, (time - then) / 1000) : 1 / 60;
      then = time;
      let resting = true;
      if (now && goal) {
        for (const key of ['x', 'w']) [now[key], speed[key]] = step(dragging ? TIGHT : LOOSE, now[key], speed[key], goal[key], dt);
        now.h = goal.h;
        now.middle = goal.middle;
        lift += ((lifted ? 1 : 0) - lift) * (1 - Math.exp(-dt / .07));
        resting = Math.abs(now.x - goal.x) < .3 && Math.abs(now.w - goal.w) < .3
          && Math.abs(speed.x) < 6 && Math.abs(speed.w) < 6 && Math.abs(lift - (lifted ? 1 : 0)) < .01;
        if (resting) {
          now = {...goal};
          speed = {x: 0, w: 0};
          lift = lifted ? 1 : 0;
        }
      }
      [sway, swayed] = step(SWAY, sway, swayed, pressing ? 1 : 0, dt);
      [shove, shoved] = step(SWAY, shove, shoved, pushed, dt);
      const settled = Math.abs(sway - (pressing ? 1 : 0)) < .002 && Math.abs(swayed) < .02
        && Math.abs(shove - pushed) < .05 && Math.abs(shoved) < .5;
      if (settled) { sway = pressing ? 1 : 0; swayed = 0; shove = pushed; shoved = 0; }
      render();
      ticking = resting && settled ? 0 : requestAnimationFrame(tick);
    }

    const run = () => { if (!ticking && !still()) { then = 0; ticking = requestAnimationFrame(tick); } };

    /**
     * Draws the capsule behind {@code part}, or hides it with none. One that was hidden is set behind
     * its part before it fades in, rather than sliding there from wherever it was last seen; with
     * {@code instant} it is put there at once.
     */
    function draw(part, instant) {
      const capsule = element();
      if (!capsule) return;
      const shape = part ? box(part) : null;
      const appearing = shape && capsule.style.opacity !== '1';
      if (shape) {
        goal = {x: shape.left, w: shape.width, h: shape.height, middle: shape.middle};
        if (instant || appearing || !now || still()) {
          cancelAnimationFrame(ticking);
          ticking = 0;
          now = {...goal};
          speed = {x: 0, w: 0};
          lift = lifted && !still() ? lift : 0;
          render();
          if (lifted && !still()) run();
        } else run();
      }
      capsule.classList.toggle('lifted', Boolean(shape && lifted));
      if (instant) capsule.style.transition = 'none';
      capsule.style.opacity = shape ? '1' : '0';
      if (instant) { capsule.getBoundingClientRect(); capsule.style.transition = ''; }
      shown = part;
    }

    /*
     * The link a finger holds down, which the capsule comes under until it lets go; or, once let go of,
     * the link it was dropped on, which it stays under until the page has followed it there (landing),
     * rather than going back to the section being left and coming again as the page scrolls.
     */
    let held = null, landing = 0;

    /**
     * Puts the capsule where it belongs, travelling there unless {@code instant}: under a link held down,
     * or else behind the page being read. A part a phone hides (the gallery's link) leaves it hidden.
     */
    function place(instant) {
      if (following || dragging) return;
      if (landing && held === current()) { clearTimeout(landing); landing = 0; held = null; }
      draw(shownFor(held || current()), instant);
    }

    /** Brings the capsule under {@code link}, lifted, while it is held; with none it goes back. */
    function hold(link) {
      clearTimeout(landing);
      landing = 0;
      held = link;
      lifted = Boolean(link);
      dragging = false;
      pushed = 0;
      place();
      run();
    }

    /** Leaves the capsule under {@code link}, no longer lifted, until the page has followed it there. */
    function land(link) {
      hold(link);
      lifted = false;
      place();
      landing = setTimeout(() => { landing = 0; held = null; place(); }, 1600);
    }

    /** The links the capsule can be dropped on: those of the island in view, from left to right. */
    function stops() {
      const island = bar();
      if (!island) return [];
      const frame = island.getBoundingClientRect();
      return [...island.querySelectorAll('nav a, .links a')].filter(link => {
        const at = link.getBoundingClientRect();
        return link !== brand(island) && at.width && at.left >= frame.left - 1 && at.right <= frame.right + 1;
      }).map(link => [link, box(link)]).filter(([, shape]) => shape);
    }

    /**
     * Drags the capsule with the finger at {@code x} on screen: centered under it, as wide as the links
     * either side of it make it there, and past the first or the last link held back more the further it
     * is pulled, with the island giving way a little after it. Says which link it is nearest.
     */
    function drag(x) {
      const island = bar(), all = stops();
      if (!island || !all.length) return null;
      const frame = island.getBoundingClientRect(), k = frame.width / (island.offsetWidth || frame.width) || 1;
      const centers = all.map(([, shape]) => shape.left + shape.width / 2);
      const at = (x - frame.left) / k, first = centers[0], last = centers[centers.length - 1];
      const over = at < first ? at - first : at > last ? at - last : 0;
      const given = over * 40 * .55 / (40 + .55 * Math.abs(over));
      const middle = at - over + given;
      let i = 0;
      while (i < centers.length - 2 && centers[i + 1] < middle) i++;
      const j = Math.min(i + 1, centers.length - 1);
      const t = j === i ? 0 : Math.max(0, Math.min(1, (middle - centers[i]) / (centers[j] - centers[i])));
      const width = all[i][1].width + (all[j][1].width - all[i][1].width) * t;
      const nearest = centers.reduce((best, center, n) => Math.abs(center - middle) < Math.abs(centers[best] - middle) ? n : best, 0);
      const capsule = element();
      if (!capsule) return null;
      if (capsule.style.opacity !== '1') draw(all[nearest][0], true);
      dragging = true;
      lifted = true;
      capsule.classList.add('lifted');
      goal = {x: middle - width / 2, w: width, h: all[i][1].height, middle: all[i][1].middle};
      pushed = given * .35;
      // With reduced motion it is put under the finger at once, and the island does not give way.
      if (still()) { pushed = 0; now = {...goal}; render(); } else run();
      return all[nearest][0];
    }

    /** Presses the island at a point on screen, or with none lets it go. */
    function press(x, y) {
      const island = bar();
      pressing = x != null;
      if (island && pressing) {
        const frame = island.getBoundingClientRect(), k = frame.width / (island.offsetWidth || frame.width) || 1;
        island.style.setProperty('--px', (x - frame.left) / k + 'px');
        island.style.setProperty('--py', (y - frame.top) / k + 'px');
      }
      run();
    }

    const shownFor = part => part && part.getBoundingClientRect().width ? part : null;

    /** The part the last island had marked, in this one. */
    function byText(text) {
      const island = bar();
      return text && island ? parts(island).find(part => part !== brand(island) && said(part) === text && part.matches('a')) || null : null;
    }

    /**
     * Rides with the island while it changes size, behind the part the old island had marked, and slides
     * to the part this page marks once the island has settled.
     */
    function follow(growing, text) {
      const start = shownFor(byText(text) || current());
      const turn = ++follows;
      following = true;
      const step = () => {
        if (turn !== follows) return;
        draw(start, true);
        requestAnimationFrame(step);
      };
      step();
      // A frame after the island has settled, once its ends have landed and it has lost its morphing
      // look: measured the moment the morph was over, the name was still riding the edge and the
      // capsule was left beside it.
      growing.finished.then(() => requestAnimationFrame(() => {
        if (turn !== follows) return;
        follows++;
        following = false;
        place();
      }), () => {});
    }

    /** Slides from the part the island had marked before a change in place to the one marked now. */
    function from(text) {
      follows++;
      following = false;
      const start = byText(text);
      if (start && start !== shownFor(current())) {
        draw(start, true);
        requestAnimationFrame(() => place());
      } else place(true);
    }

    return {place, follow, from, hold, land, drag, press, get shown() { return shown; }};
  })();

  /*
   * A link pressed in the island draws the capsule under the finger at once, swollen a little, as a tab
   * bar's glass comes under a thumb, and the island itself swells and lights up where it was touched.
   * The capsule can then be carried: it follows the finger along the island, and let go, it settles on
   * the link nearest it, which is followed as if it had been clicked. A finger on the capsule (the page
   * being read) carries it at once; on another link it must rest a moment first, so a finger that only
   * means to scroll the links on a phone still does, and the browser's scrolling cancels the press.
   * The mouse carries it from any link at once. Let go without carrying it, a link is clicked as always.
   */
  const LINKS = 'header nav a, header .links a', PRESSED = LINKS + ', header #theme, header #navtoggle';
  let pressed = null, swallow = false, clicking = false;
  const gripped = new WeakSet();
  // Only while a carry may begin are a finger's moves kept from scrolling the page or the links; the
  // listener is on the island alone, so the rest of the page scrolls without waiting for it.
  const grip = island => {
    if (!island || gripped.has(island)) return;
    gripped.add(island);
    island.addEventListener('touchmove', event => { if (pressed && pressed.link && pressed.ready) event.preventDefault(); }, {passive: false});
  };
  grip(bar());
  addEventListener('pointerdown', event => {
    const island = bar(), part = event.button === 0 && event.target.closest ? event.target.closest(PRESSED) : null;
    if (!island || !part || part === brand(island)) return;
    grip(island);
    const link = part.matches(LINKS) ? part : null, mouse = event.pointerType === 'mouse';
    pressed = {link, id: event.pointerId, x: event.clientX, carried: false, ready: mouse || (link && link === Mark.shown), timer: 0};
    Mark.press(event.clientX, event.clientY);
    if (!link) return;
    Mark.hold(link);
    if (!pressed.ready) {
      const mine = pressed;
      mine.timer = setTimeout(() => { mine.ready = true; }, 260);
    }
  });
  addEventListener('pointermove', event => {
    if (!pressed || event.pointerId !== pressed.id || !pressed.link) return;
    if (!pressed.carried && (!pressed.ready || Math.abs(event.clientX - pressed.x) < 6)) return;
    pressed.carried = true;
    Mark.drag(event.clientX);
  }, {passive: true});
  const letGo = event => {
    if (!pressed || event.pointerId !== pressed.id) return;
    const {link, carried, timer} = pressed;
    clearTimeout(timer);
    pressed = null;
    Mark.press(null);
    if (!link) return;
    if (event.type === 'pointercancel') return Mark.hold(null);
    if (!carried) return Mark.land(link);
    // Carried, it is followed to where it was dropped, and the click the browser makes of the press (on
    // the link it began on, when let go over it) is not.
    const dropped = Mark.drag(event.clientX);
    swallow = true;
    setTimeout(() => { swallow = false; });
    if (!dropped) return Mark.hold(null);
    Mark.land(dropped);
    clicking = true;
    dropped.click();
    clicking = false;
  };
  addEventListener('pointerup', letGo);
  addEventListener('pointercancel', letGo);
  addEventListener('click', event => {
    if (!swallow || clicking || !event.target.closest || !event.target.closest(LINKS)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  // A link dragged would otherwise be picked up by the browser to be dropped somewhere else.
  addEventListener('dragstart', event => { if (event.target.closest && event.target.closest(LINKS)) event.preventDefault(); });


  /**
   * Names the part of the island the page being read is, or with none (or the site's name) marks
   * nothing; with {@code undefined} it goes back to finding it by itself.
   */
  function markPart(part) {
    const island = bar();
    named = part === undefined ? undefined : part && island && part !== brand(island) ? part : null;
    Mark.place();
  }

  // Read right after the bar, before the page first draws: the island is held at the size the last
  // page left it, and morphs to its own once everything that fills it (the wiki's links) is in.
  const left = leftBehind();
  const island = bar();
  if (island && left && !still()) {
    island.classList.add('morphing');
    island.style.width = left.width + 'px';
    island.style.height = left.height + 'px';
    // What the last island did not hold waits unseen, or the page's first frame showed it before it
    // faded in.
    const held = new Set(left.held || []);
    for (const part of parts(island)) if (!held.has(said(part))) part.style.opacity = '0';
    for (const [part, side] of ends(island)) ride(part, side, 0, 0);
    // Pinned again whenever what the island holds changes, before that change is drawn: pinned only
    // once a frame, a page's name the wiki wrote in showed for a frame before it was hidden to fade
    // in, so it seemed to arrive twice.
    const watch = new MutationObserver(() => { if (island.style.width) pin(island, held); });
    watch.observe(island, {childList: true, subtree: true, characterData: true});
    const holding = () => {
      if (!island.style.width) { watch.disconnect(); return; }
      pin(island, held);
      requestAnimationFrame(holding);
    };
    holding();
    // The size it is held at is let go of with its transitions off, so what it is measured at is the
    // size it settles at: let go of with them on, the height was caught half way, and the rest of
    // its transition showed as a jump once the morph was over.
    const arrive = () => fonts().then(() => requestAnimationFrame(() => {
      island.style.transition = 'none';
      island.style.width = island.style.height = '';
      island.classList.remove('morphing');
      if (!morph(left)) Mark.place(true);
      island.getBoundingClientRect();
      island.style.transition = '';
    }));
    if (document.readyState === 'loading') addEventListener('DOMContentLoaded', arrive, {once: true});
    else arrive();
  } else {
    const first = () => fonts().then(() => requestAnimationFrame(() => Mark.place(true)));
    if (document.readyState === 'loading') addEventListener('DOMContentLoaded', first, {once: true});
    else first();
  }

  // The mark follows the section being read as the page scrolls, once a frame at most.
  let queued = false;
  addEventListener('scroll', () => {
    scrolled();
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      Mark.place();
    });
  }, {passive: true});
  addEventListener('resize', () => Mark.place(true));
  addEventListener('load', () => Mark.place(true));
  scrolled();

  // Links too many for a narrow island scroll inside it; the fade at the end says there are more,
  // and goes once the last of them is in view.
  const links = document.querySelector('header nav');
  const overflows = () => {
    if (!links) return;
    links.classList.toggle('overflows', links.scrollWidth - links.clientWidth - links.scrollLeft > 2);
  };
  if (links) {
    links.addEventListener('scroll', () => Mark.place(true), {passive: true});
    links.addEventListener('scroll', overflows, {passive: true});
    addEventListener('resize', overflows);
    addEventListener('load', overflows);
    overflows();
  }

  return {measure, morph, around, mark: markPart};
})();

/*
 * Visits are counted by Cloudflare Web Analytics, from this file because every page of every site
 * loads it. The count keeps no cookie and stores nothing on the reader's device, so it needs no
 * consent banner, and it follows the wiki from page to page as it pushes each one onto the history.
 * Only the live host is counted: a local preview or a draft is not a visit, and neither is the owner
 * reading the visits on stats/.
 */
(() => {
  const TOKEN = 'f2a78f72557c401e8ea0583994e39c32';
  if (location.hostname !== 'zypec.github.io' || location.pathname.startsWith('/stats/')) return;
  const beacon = document.createElement('script');
  beacon.defer = true;
  beacon.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  beacon.dataset.cfBeacon = JSON.stringify({token: TOKEN});
  document.head.append(beacon);
})();
