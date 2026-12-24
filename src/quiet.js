// Hides the link pop-up in Google Sheets and lets Ctrl+click (Cmd+click on a Mac) open the link.
(() => {
  const api = globalThis.browser ?? globalThis.chrome;
  const root = document.documentElement;
  const BUBBLE = ".docs-multi-linkbubble-bubble, .docs-linkbubble-bubble";
  const WAIT = 4000; // how long Sheets may take to work out a cell's link, in ms. It is slowest just after a sheet opens.
  const settings = { hide: true, click: true };
  let turn = 0;
  let pressed = null;

  const apply = () => (root.dataset.quietLinks = settings.hide ? "on" : "off");
  apply();
  api.storage.local.get(settings).then((saved) => (Object.assign(settings, saved), apply()));
  api.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    for (const key of Object.keys(settings)) if (changes[key]) settings[key] = changes[key].newValue ?? true;
    apply();
  });

  const visible = (el) => el.offsetWidth > 0 && el.offsetHeight > 0;

  // What the pop-up says right now, and where it is.
  function readBubble() {
    const el = [...document.querySelectorAll(BUBBLE)].find(visible);
    if (!el) return null;
    const urls = new Map();
    // The address is on the pop-up's card before the link inside it is ready, so look at both.
    for (const x of el.querySelectorAll("[data-url], a[href]")) {
      const url = x.dataset.url || x.href;
      if (/^(https?|mailto):/i.test(url) && URL.canParse(url) && !(urls.get(url) instanceof HTMLAnchorElement)) urls.set(url, x);
    }
    const { left, right, top, bottom } = el.getBoundingClientRect();
    return urls.size ? { urls, left, right, top, bottom } : null;
  }

  // The outline Sheets draws round the cell that was just clicked.
  function activeCell() {
    const sides = [...document.querySelectorAll(".active-cell-border")].filter(visible).map((e) => e.getBoundingClientRect());
    if (!sides.length) return null;
    return {
      left: Math.min(...sides.map((r) => r.left)),
      right: Math.max(...sides.map((r) => r.right)),
      top: Math.min(...sides.map((r) => r.top)),
      bottom: Math.max(...sides.map((r) => r.bottom)),
    };
  }

  // The pop-up of the last cell can stay for a moment after the pointer moves on.
  // It belongs to this cell only if it touches the cell and starts inside it.
  const touches = (b, c) => b && c && (Math.abs(b.top - c.bottom) <= 8 || Math.abs(b.bottom - c.top) <= 8);
  const belongs = (b, c) => touches(b, c) && b.left >= c.left - 3 && b.left < c.right - 3;
  // At the right edge of the window Sheets slides the pop-up left, so we cannot tell which cell it is for.
  const unsure = (b, c) => touches(b, c) && b.right > innerWidth - 60 && b.left < c.right && b.right > c.left;

  function peek() {
    root.dataset.quietLinks = "peek";
  }

  function open(bubble) {
    // Several links in one cell: show the pop-up so you can choose.
    if (bubble.urls.size > 1) return peek();
    const [[url, anchor]] = bubble.urls;
    const here = location.pathname.match(/\/d\/[^/]+/)?.[0];
    const target = new URL(url);
    // A link to a place in this same spreadsheet: let Sheets go there itself.
    if (here && target.hostname === location.hostname && target.pathname.includes(`${here}/`)) return anchor instanceof HTMLAnchorElement ? anchor.click() : void (target.hash && (location.hash = target.hash));
    window.open(url, "_blank", "noopener,noreferrer");
  }

  const inGrid = (e) => e.target instanceof Element && e.target.closest(".grid-container, .waffle-background-container, #waffle-grid-container") && !e.target.closest(BUBBLE);

  addEventListener(
    "mousedown",
    (e) => {
      turn++;
      pressed = null;
      if (root.dataset.quietLinks === "peek" && !(e.target instanceof Element && e.target.closest(BUBBLE))) apply();
      const modifier = /Mac/i.test(navigator.platform) ? e.metaKey : e.ctrlKey;
      if (!e.isTrusted || e.button !== 0 || !modifier || e.shiftKey || e.altKey || !settings.hide || !settings.click || !inGrid(e)) return;
      pressed = { x: e.clientX, y: e.clientY, bubble: readBubble() }; // Sheets hides the pop-up on click, so read it first
    },
    true,
  );

  addEventListener(
    "mouseup",
    async (e) => {
      const start = pressed;
      pressed = null;
      if (!start || !e.isTrusted || Math.hypot(e.clientX - start.x, e.clientY - start.y) > 4) return; // a drag, not a click
      const mine = turn;
      const until = performance.now() + WAIT;
      let bubble = start.bubble;
      do {
        await new Promise((ok) => setTimeout(ok, 30));
        if (mine !== turn) return;
        const cell = activeCell();
        if (cell && (start.x < cell.left || start.x > cell.right || start.y < cell.top || start.y > cell.bottom)) continue; // outline not moved yet
        if (belongs(bubble, cell)) return open(bubble);
        bubble = readBubble();
      } while (performance.now() < until);
      // Show the pop-up rather than guess.
      if (unsure(readBubble(), activeCell())) peek();
    },
    true,
  );

  addEventListener("keydown", (e) => root.dataset.quietLinks === "peek" && e.key === "Escape" && apply(), true);
})();
