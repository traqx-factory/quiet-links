const api = globalThis.browser ?? globalThis.chrome;
const hide = document.getElementById("hide");
const click = document.getElementById("click");

if (/Mac/i.test(navigator.platform)) for (const id of ["key", "key2"]) document.getElementById(id).textContent = "⌘";

api.storage.local.get({ hide: true, click: true }).then((s) => {
  hide.checked = s.hide;
  click.checked = s.click;
  click.disabled = !s.hide;
});
for (const box of [hide, click])
  box.addEventListener("change", () => {
    api.storage.local.set({ [box.id]: box.checked });
    click.disabled = !hide.checked;
  });
