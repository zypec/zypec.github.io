/*
 * The theme switch (#theme), the same on every page of every site: the wiki loads it before wiki.js, the
 * pages around the wiki at their end. Three states, and the middle one is invisible: with no stamp the page
 * follows the system, so a naive cycle could step from "auto" to the theme the system was already showing
 * and look dead. Leaving auto therefore goes to the opposite of what is on screen, and the button says
 * which of the three it is in. One key for every site, so the choice follows the reader between them; the
 * inline script in each page's head reads it before the first paint.
 *
 * A page that draws to match the theme asks Theme.showing() and listens for 'themechange' on window.
 */
const Theme = (() => {
  const KEY = 'zypec-theme';
  const root = document.documentElement;
  const NAME = {auto: 'Auto', light: 'Light', dark: 'Dark'};
  const GLYPH = '<svg class="themeglyph" viewBox="0 0 24 24" aria-hidden="true"><g class="tg-sun"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M5.3 5.3l1.55 1.55M5.3 18.7l1.55-1.55"/><path class="tg-rays" d="M19.3 12h2.2M17.15 17.15l1.55 1.55M17.15 6.85l1.55-1.55"/></g><path class="tg-half" fill="currentColor" d="M12 7.8a4.2 4.2 0 0 1 0 8.4z"/></g><g class="tg-moon" fill="currentColor"><path d="M20.6 14.6A8.6 8.6 0 0 1 9.4 3.4a8.6 8.6 0 1 0 11.2 11.2z"/></g></svg>';
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const system = () => dark.matches ? 'dark' : 'light';
  const stamped = () => root.getAttribute('data-theme');
  const state = () => stamped() === 'dark' || stamped() === 'light' ? stamped() : 'auto';
  /** The theme on screen, for anything that has to be drawn to match it. */
  const showing = () => state() === 'auto' ? system() : state();

  function next() {
    const own = system(), other = own === 'dark' ? 'light' : 'dark';
    const cycle = ['auto', own, other];
    return cycle[(cycle.indexOf(state() === 'auto' ? 'auto' : stamped()) + 1) % 3];
  }

  const button = document.getElementById('theme');

  function paint() {
    if (!button) return;
    const icon = button.querySelector('.icon');
    if (icon && !icon.firstChild) icon.innerHTML = GLYPH;
    const now = state();
    button.querySelector('.text').textContent = NAME[now];
    button.title = (now === 'auto' ? `Following the system (${system()})` : `Forced ${now}`) + `, next: ${NAME[next()]}`;
  }

  function apply(theme) {
    if (theme === 'auto') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', theme);
    try {
      if (theme === 'auto') localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, theme);
    } catch (unavailable) {}
    paint();
    dispatchEvent(new Event('themechange'));
  }

  /** The new theme is uncovered by a circle growing from the button, where the browser can draw it. */
  function turn(theme) {
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return apply(theme);
    const box = button.getBoundingClientRect();
    const x = box.left + box.width / 2, y = box.top + box.height / 2;
    const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.classList.add('theming');
    const turning = document.startViewTransition(() => apply(theme));
    turning.finished.finally(() => root.classList.remove('theming'));
    turning.ready.then(() => root.animate(
      {clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`]},
      {duration: 600, easing: 'cubic-bezier(.65,0,.35,1)', pseudoElement: '::view-transition-new(root)'})).catch(() => {});
  }

  if (button) button.onclick = () => turn(next());
  dark.addEventListener('change', () => {
    paint();
    if (state() === 'auto') dispatchEvent(new Event('themechange'));
  });
  paint();

  return {showing};
})();
