# kit

The shared theme and wiki shell for my project sites. Each project's build copies every `.css` and `.js`
in `kit/` into its own site, so the sites don't depend on each other at runtime and a new kit file needs no
change in the projects.

| File | Purpose |
|---|---|
| `template.html` | The wiki page. The generator fills in `__TITLE__`, `__DESCRIPTION__`, `__ICON__`, `__KIT__` (path to the kit), `__HEAD__`, `__BRAND__`, `__VERSION__`, `__SEARCH__`, `__SCRIPTS__` and `__DATA__`. |
| `wiki.js` | The wiki shell: table of contents, search, routing, guides, previous/next links, front page, theme. The comment at the top documents the data it reads and the extension API. |
| `base.css` | What every page shares, imported by `wiki.css` and `front.css`: the palette, the top bar, the theme switch and the buttons. |
| `wiki.css` | Styles for the wiki shell. |
| `front.css` | Styles for front pages, statistics pages and the portfolio. |
| `theme.js` | The theme switch (`#theme`) on every page; the wiki loads it before `wiki.js`. `Theme.showing()` says which theme is on screen. |
| `content.js` | Renders a page from Markdown: `<main data-content="content.md">`, with `::: kind` blocks that the page defines. The format is documented at the top of the file. It also gives the pieces every front page draws with: `Content.button`, `Content.soon`, `Content.media`, `Content.away`. |
| `island.js` | The top bar. It animates between pages, shrinks when the page is scrolled and marks the page or section being read. Load it right after `</header>` on every page. It also counts the visit, through Cloudflare Web Analytics, on the live host only. |
| `lost.css`, `lost.js` | The page for an address that isn't there: each site's `404.html`, which GitHub Pages serves at any missing address under it. The 404 is drawn as a still scatter plot with the reader as the one point off the chart; `lost.css` shows how a page is laid out, and a page sets `--outlier` to a color apart from its accent. Every link and file in a 404 page is written from the host's root (`/Izomap/kit/…`), in the folder's exact case. |
| `lightbox.js` | Opens gallery images over the page with previous/next/close buttons, arrow keys and Escape: `Lightbox.wire('.gallery a')`. On a touch screen a picture pulled down goes back to the gallery and one pushed sideways steps to the next. An element marked `data-live` (its value is the label a screen reader reads) opens as a scaled copy of itself, so an animated demo keeps moving. Styles are in `front.css`. |

## Colors

Every color is written once for both themes with `light-dark()`, and `color-scheme` on `<html>` picks the
theme: the system's, unless the pre-paint script stamped `data-theme`. A site sets its own accent by
redefining these after `wiki.css` or `front.css`:

```css
:root{--accent:light-dark(#5458c8,#8f93ff);--accent-ink:light-dark(#4447b3,#a9acff);
  --accent-soft:light-dark(#5458c812,#8f93ff17);--accent-line:light-dark(#5458c840,#8f93ff45)}
```

The older form, the four in light and again under `@media (prefers-color-scheme:dark)` and
`:root[data-theme=dark]`, still works. A token a script reads with `getPropertyValue` reads back as the
`light-dark()` it was written as; read it through an element's computed `color` instead (Particles+'s
`themed()` does). Text on a filled accent (a primary button) uses `--on-accent`: white in light mode, near
black in dark mode. If that doesn't work with your accent, redefine `--on-accent` too.

## Fonts

Headings are set in Merriweather (`--display`), and each page asks for it in its own `<head>`, in the same
request as the page's other faces, before `front.css` or `wiki.css`; `template.html` does so for the wiki.
The kit no longer imports it: found from inside `base.css` it waited for two stylesheets in a row first.

```html
<link href="https://fonts.googleapis.com/css2?family=Merriweather:ital,opsz,wght@0,18..144,400..800;1,18..144,400..800&family=…&display=swap" rel="stylesheet">
```

## Motion

Two curves for the pages: `--spring` passes its end a little and comes back, for motion with a push behind
it (a tile set down); `--settle` arrives without passing it, for a change of state (a press letting go, a
filter's highlight sliding). A press shows the moment the pointer is down (`:active`): page buttons give a
little, the island swells. The island moves on
real springs (`--liquid` in CSS, `spring()` in `island.js`), as a drop of liquid: it overshoots a little and
settles, thins while it stretches fast, its capsule stretches as it travels and comes under a finger that
presses a link, and what it newly holds arrives as the Dynamic Island's contents do, small and out of a
soft blur. Pressed it swells and lights where it was touched. Its capsule can be carried: held and moved
along the island, it follows, and let go it settles on the nearest link, which is followed (on a touch
screen at once from the capsule, from another link after a moment's rest, so the links can still be
scrolled). Links
have no hover pill: the capsule is the only one. That is the island's alone. Everywhere else things come in
by fading, never out of a blur or rising into place, and the theme fades over the whole page at once:
those are the entrances every page has now, and the kit's pages should not read as any page. With reduced
motion nothing moves, but colors and opacity still cross over in .15s, and `Content.media` films hold still
on their poster.

The island is drawn as a drop of water on the screen (`--drop`, `--drop-filter`): nearly clear, dark along
its top edge and bright along its foot, with two glints and a shadow under it, and the page's mark pressed
into it. The frosted glass (`--glass`, `--glass-filter`, `--glass-rim`, `--glass-glow`, `--glass-shadow`)
is for everything else that floats: the wiki's menu, Izomap's filters, Sudoku's arrows. With reduced
transparency or more contrast both are solid.

## Buttons

One `.btn.primary` on a page, the action a first visit should take; every other `.btn` is an underlined
link, and `.btn.soon` (`Content.soon`) is what is not out yet, underlined with dots at the same depth and
weight so a row's lines stay level. Write them with `Content.button(['Words', 'href', 'primary'])`.

## The top bar

Every page uses the same bar so buttons don't move between pages.

1. **Left:** the site's logo, linking to the site's front page (the portfolio links to itself).
2. **Right, in this order**, only the ones the site has: **Gallery, Docs, Statistics, Feedback,
   Portfolio**, then the **theme switch**, always last. Gallery, a section of the front page, comes first
   so the capsule scrolling down to it from the top does not leap over Docs.
3. **Same links on every page of a site** (front page, statistics page, wiki), and every link points to
   the same place from every page (Gallery from the statistics page is `../#gallery`). The one exception
   is the wiki, which leaves Gallery out of its `links`: the gallery is a section of the front page, and
   the wiki already leads there through Home. The current page
   stays in the bar, marked by `class="on"` (`aria-current="page"` in the wiki). `island.js` draws a soft
   capsule behind the link of the bar the reader is on and slides it as they move: the link of the section
   scrolled to (`#gallery`, `#projects`), the `on` link on a page of its own, and in the wiki whatever
   `Island.mark(part)` names (Feedback on the feedback page, nothing on its other pages: Home leads away to
   the front page). The site's name on the left is never marked: at the top of a front page, before any section is reached, there is no capsule. Coming from
   another page it starts behind the link that page had marked. In the wiki, Docs is replaced by **Home**
   (the project's front page), and the wiki's name in the bar opens the wiki's home.
4. **Portfolio** is on every page except the portfolio, whose bar lists its sections: **Projects, Contact**.
5. **On phones** (640px and narrower) the links with `class="roomy"` are hidden: always **Gallery** and
   **Feedback**. Docs, Statistics and Portfolio stay. The theme switch has the same size and spacing on
   front pages and in the wiki. In the wiki the links move into the table of contents on phones.

Current bars:

| Site | Bar |
|---|---|
| Portfolio | Projects, Contact, theme |
| Particles+ | Gallery, Docs, Statistics, Feedback, Portfolio, theme (the wiki: Home, Statistics, Feedback, Portfolio, theme) |
| Izomap | Gallery, Docs, Portfolio, theme (the wiki: Home, Portfolio, theme) |
| MetroCrafter | Portfolio, theme |
| Sudoku | Gallery, Portfolio, theme |

Front and statistics pages write the bar as `<header><a class="home">…</a><nav>…links…<button id="theme">`.
The wiki builds its bar from `site.links` and links to the front page from `site.front` (see the top of
`wiki.js`). When you add a link, put it in the order above and add it to every page of that site at once.

## Extending the wiki

A wiki with pages of its own (like the Particles+ script reference) registers them before starting:

```js
Wiki.register({entries: filter => [...], render: id => drawn, home: () => {...}, leave: () => {...}});
Wiki.start();
```

A wiki with nothing extra just calls `Wiki.start()`.

## Writing a wiki page

A reader comes to a wiki with one question and leaves when it is answered, so a page is laid out to be
scanned before it is read, and each kind of content has one shape, the same on every site:

- **Anything looked up is a list of rows** (`.args`, each `.arg` a row): settings, arguments, commands,
  permissions, fields, files. A row names the thing (`.k`, in the code face, or `.k.w` for words), says
  what it is in one line (`.s`), carries its tags at the end (`.meta`: required, a type, `.tag.def` for the
  default) and opens on the rest when there is a rest (`details.arg`; `.arg.flat` does not open). A
  `.head` row above the first names the columns, and `.args.names` gives long names a third of the row.
- **A table only to compare**: values read across three or more columns. Two columns is a list of rows.
- **A tile only to go somewhere**, never a list of facts.
- **The answer first**: the lede says what the page is for, a row's line is the answer and its inside the
  details, and bold marks the one word a reader scans for, never a sentence.
- Every page has its group's crumb (`.crumb`) above a title in the display face, and starts at the same
  distance from the contents. `#page/heading` opens a guide at a heading, and `#page/<id>` at the row with
  that id, opened and outlined for a moment.

## To do

- **Izomap's wiki** is not on the rule above yet. Its config reference is already rows, but its guides hold
  19 Markdown tables: the two-column ones (a key and what it does, a slot and what it holds) become rows,
  drawn by its generator the way `.args` expects, and a table stays only where values are compared.
  Nothing in the kit has to change for it.

## Other notes

- A front page meant to be edited without HTML keeps its text in a `content.md` next to it and renders it
  with `content.js`. Each `content.md` starts with a comment listing the blocks its page supports.
- The theme choice is saved in `localStorage` under `zypec-theme`, so it carries over between sites.
- When `kit/` changes, `.github/workflows/kit.yml` checks it and triggers a rebuild of the project sites.
