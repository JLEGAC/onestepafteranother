import { tr, attrText } from "./i18n.js";
import { getCurrentWeek } from "./data.js";
import { modal } from "./views.js";
import { esc } from "./identity-views.js";

export const previousActions = state => {
  const {start} = getCurrentWeek(state);
  return state.actions.filter(a => a.status === "weekly" && a.weekId && a.weekId < start);
};
export const matches = (title, query) => {
  const fold = value => String(value ?? "").normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();
  return fold(title).includes(fold(query.trim()));
};
export function searchRecords(state, query) {
  if (!query.trim()) return [];
  return [
    ...state.actions.map(a => ({...a, kind:"action"})),
    ...state.goals.map(g => ({...g, kind:"goal"}))
  ].filter(x => matches(x.title,query)).slice(0,40);
}
export function quickCapture() {
  return modal(tr("audit.quick"), `<form id="quick-action"><label>${tr("audit.actionLabel")}<input name="title" maxlength="160" required></label><p class="form-hint">${tr("audit.quickHelp")}</p></form>`,
    `<button class="button button-outline" name="choice" value="inbox" form="quick-action">${tr("audit.keep")}</button><button class="button button-primary" name="choice" value="plan" form="quick-action">${tr("audit.plan")}</button>`);
}
export function resumeForm(state) {
  const actions=previousActions(state);
  return modal(tr("audit.resume"),`<p>${tr("audit.resumeHelp")}</p>${actions.map(a=>`<article class="settings-card"><strong>${esc(a.title)}</strong><div class="journey-buttons"><button data-action="schedule-action" data-id="${esc(a.id)}">${tr("audit.plan")}</button><button data-action="resume-reserve" data-id="${esc(a.id)}">${tr("audit.reserve")}</button><button data-action="resume-drop" data-id="${esc(a.id)}">${tr("audit.drop")}</button></div></article>`).join("")||`<p>${tr("audit.emptyResume")}</p>`}`);
}
export function searchPage() {
  return `<h1>${tr("audit.search")}</h1><label>${tr("audit.searchLabel")}<input id="journey-query" type="search" maxlength="120"></label><p id="journey-count" role="status"></p><ul id="journey-results"></ul>`;
}
export function bindSearch(host,state) {
  const field=host.querySelector("#journey-query"); if(!field)return;
  field.addEventListener("input",()=>{
    const results=searchRecords(state,field.value);
    host.querySelector("#journey-count").textContent=field.value.trim()?tr("audit.results",results.length):"";
    const list=host.querySelector("#journey-results");
    list.replaceChildren(...results.map(row=>{
      const item=document.createElement("li"),button=document.createElement("button");
      button.className="button button-outline";button.type="button";
      button.dataset.searchId=row.id;button.dataset.searchKind=row.kind;
      button.textContent=tr(row.kind==="goal"?"audit.goalResult":"audit.actionResult",row.title);
      item.append(button);return item;
    }));
  });
}
export function archivePage(state) {
  const rows=["stones","pillars","goals"].flatMap(kind=>state[kind].filter(x=>x.archivedAt).map(x=>`<li><span>${esc(x.title)}</span> <button type="button" class="button button-outline" data-action="archive-item" data-kind="${kind}" data-id="${esc(x.id)}">${tr("audit.restore")}</button></li>`));
  return `<h1>${tr("audit.archive")}</h1><p>${tr("audit.archiveHelp")}</p><ul>${rows.join("")||tr("audit.emptyArchive")}</ul>`;
}
