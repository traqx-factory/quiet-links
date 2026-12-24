// Quick, repeatable checks in real Chromium against a stand-in page that behaves like Google Sheets.
// node test/mock.js   (set CHROME to the browser's path)
const path = require("path"), fs = require("fs"), os = require("os");
const { chromium } = require("playwright-core");
const src = path.resolve(__dirname, "../src");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// Cells are 200 x 30. Each has a name, a place and its links. The outline and pop-up use Google's class names.
const PAGE = `<!doctype html><title>stand-in</title><style>body{margin:0}.cell,.active-cell-border,.docs-multi-linkbubble-bubble{position:absolute}.cell{width:200px;height:30px;outline:1px solid #ccc}.active-cell-border{background:blue}.docs-multi-linkbubble-bubble{width:320px;height:50px;background:#eee;display:none}</style>
<div class="grid-container" style="position:absolute;inset:0"></div><div class="docs-multi-linkbubble-bubble"><div class="docs-linkbubble-bubble"></div></div>
<script>
const cells = { one:[0,100,["https://example.com/one"]], none:[200,100,[]], many:[0,200,["https://example.com/a","https://example.com/b"]], bad:[0,300,["javascript:document.title='RAN'"]], edge:[innerWidth-200,100,["https://example.com/edge"]], here:[0,400,["https://docs.google.com/spreadsheets/d/x/edit#gid=5"]] };
const grid = document.querySelector('.grid-container'), pop = document.querySelector('.docs-multi-linkbubble-bubble');
for (let i=0;i<4;i++) grid.insertAdjacentHTML('beforeend','<div class="active-cell-border"></div>');
window.delay = 100; window.sticky = false; let timer;
for (const [name,[x,y,links]] of Object.entries(cells)) {
  const c = document.createElement('div'); c.className='cell'; c.id=name; c.textContent=name; c.style.left=x+'px'; c.style.top=y+'px'; grid.append(c);
  const show = () => { if (!links.length) return; pop.style.left=Math.min(x+15,innerWidth-330)+'px'; pop.style.top=y+31+'px'; pop.firstChild.replaceChildren(...links.map(u=>{const d=document.createElement('div');d.dataset.url=u;const a=document.createElement('a');a.href=u;a.dataset.url=u;a.textContent=u;d.append(a);return d})); pop.style.display='block'; };
  c.onmouseenter = () => { clearTimeout(timer); if (links.length) timer=setTimeout(show, window.delay); };
  c.onmouseleave = () => { clearTimeout(timer); if (!window.sticky) pop.style.display='none'; };
  c.onmousedown = () => { if (!window.keep) pop.style.display='none'; clearTimeout(timer); timer=setTimeout(show, window.delay+50); [[x,y,200,2],[x,y+30,200,2],[x,y,2,30],[x+200,y,2,30]].forEach((r,i)=>Object.assign(document.querySelectorAll('.active-cell-border')[i].style,{left:r[0]+'px',top:r[1]+'px',width:r[2]+'px',height:r[3]+'px'})); };
}
</script>`;
(async () => {
  const c = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), "qlm-")), { executablePath: process.env.CHROME, headless: false, viewport: { width: 1000, height: 700 }, args: ["--headless=new", "--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu", `--disable-extensions-except=${src}`, `--load-extension=${src}`] });
  await c.route("**/*", (r) => r.fulfill({ contentType: "text/html", body: r.request().url().includes("/spreadsheets/") ? PAGE : "<title>opened</title>" }));
  const p = await c.newPage();
  let failed = 0;
  const check = (ok, what, extra) => { console.log(ok ? "ok  " : "FAIL", what, ok ? "" : JSON.stringify(extra)); ok || failed++; };
  const fresh = async (set = {}) => { for (const q of c.pages()) if (q !== p) await q.close(); await p.goto("https://docs.google.com/spreadsheets/d/x/edit"); await p.evaluate((s) => Object.assign(window, s), set); await p.mouse.move(500, 600); };
  const state = async () => ({ tabs: c.pages().filter((q) => q !== p).map((q) => q.url()), mode: await p.evaluate(() => document.documentElement.dataset.quietLinks), url: p.url(), title: await p.title(), seen: await p.evaluate(() => { const e = document.querySelector(".docs-multi-linkbubble-bubble"); return e.offsetWidth > 0 && getComputedStyle(e).visibility === "visible" && getComputedStyle(e.querySelector("a") || e).visibility === "visible"; }) });
  const click = async (id, { settle = 300, ctrl = true, after = 900 } = {}) => { await p.hover("#" + id); await wait(settle); if (ctrl) await p.keyboard.down("Control"); await p.mouse.down(); await p.mouse.up(); if (ctrl) await p.keyboard.up("Control"); await wait(after); return state(); };
  let s;
  await fresh(); await p.hover("#one"); await wait(300); s = await state();
  check(!s.seen && s.mode === "on", "pop-up hidden", s);
  s = await click("one"); check(s.tabs.join() === "https://example.com/one", "Ctrl+click opens the link once", s);
  await fresh({ delay: 600 }); s = await click("one", { settle: 0, after: 1800 }); check(s.tabs.join() === "https://example.com/one", "Ctrl+click before the pop-up is ready", s);
  await fresh(); s = await click("one", { ctrl: false }); check(!s.tabs.length && !s.seen, "plain click opens nothing", s);
  await fresh({ sticky: true, keep: true }); await p.hover("#one"); await wait(300); s = await click("none", { settle: 0, after: 4800 }); check(!s.tabs.length && !s.seen, "a pop-up left over from the next cell is never used or shown", s);
  await fresh(); s = await click("many"); check(!s.tabs.length && s.seen, "several links: the pop-up shows", s);
  await p.keyboard.press("Escape"); s = await state(); check(!s.seen, "Escape hides it again", s);
  await fresh(); s = await click("bad", { after: 4600 }); check(!s.tabs.length && s.title !== "RAN", "script addresses are ignored", s);
  await fresh(); s = await click("edge", { after: 4600 }); check(!s.tabs.length && s.seen, "at the window's edge: shows the pop-up, never guesses", s);
  await fresh(); s = await click("here"); check(!s.tabs.length && s.url.endsWith("#gid=5"), "a link inside the same spreadsheet stays in the tab", s);
  await c.close();
  process.exit(failed ? 1 : 0);
})();
