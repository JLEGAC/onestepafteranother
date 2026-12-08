export function modalController(root,onCancel) {
  let opener;
  function show(html) {
    if (!root.querySelector("dialog[open]")) opener = document.activeElement;
    root.replaceChildren();
    root.innerHTML = html;
    const dialog = root.querySelector("dialog");
    dialog?.addEventListener("cancel", event => { event.preventDefault(); onCancel(); });
    dialog?.showModal();
    dialog?.querySelector(".modal-card")?.focus();
  }
  function close() {
    const dialog = root.querySelector("dialog");
    if (!dialog) return;
    dialog.close();
    root.replaceChildren();
    if (opener?.isConnected) opener.focus({preventScroll:true});
    else document.querySelector("#page-content")?.focus({preventScroll:true});
    opener = null;
  }
  return {show, close};
}
