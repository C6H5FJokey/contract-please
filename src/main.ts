import { campaign, findChapter } from "./chapters.js";
import { chapterProgress, chapterUnlocked, chapterUrl } from "./progress.js";

const params = new URLSearchParams(location.search);
const requested = params.get("chapter");
const entry = findChapter(requested);
const { completed, statuses } = chapterProgress(localStorage);

if (entry && (entry.status === "demo" || chapterUnlocked(entry.chapter.id, completed))) {
  document.getElementById("lobby")!.hidden = true;
  document.getElementById("workspace")!.hidden = false;
  document.getElementById("mast-actions")!.hidden = false;
  document.title = `${entry.chapter.title} | 来，签合同`;
  void import("./app.js").then(({ mountNegotiation }) => mountNegotiation(entry));
} else {
  addEventListener("pageshow", event => { if (event.persisted) location.reload(); });
  if (requested !== null) {
    params.delete("chapter");
    const search = params.toString();
    history.replaceState(null, "", location.pathname + (search ? `?${search}` : "") + location.hash);
  }
  const list = document.getElementById("chapter-list")!;
  const continueLink = document.querySelector<HTMLAnchorElement>("#lobby-continue")!;
  const continueLabel = document.getElementById("lobby-continue-label")!;
  const cnIndex = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十"];
  const chapterLabel = (index: number) => `第${cnIndex[index] ?? String(index + 1)}章`;
  const cards = campaign.map((entry, index) => {
    const { chapter } = entry;
    const unlocked = chapterUnlocked(chapter.id, completed);
    const done = completed.has(chapter.id);
    const reviewable = statuses.get(chapter.id) === "reviewable";
    const inProgress = statuses.get(chapter.id) === "inProgress";
    const item = document.createElement("li");
    const card = document.createElement(unlocked ? "a" : "div");
    card.className = `invitation${unlocked ? "" : " locked"}`;
    if (card instanceof HTMLAnchorElement) card.href = chapterUrl(chapter.id);
    const mark = document.createElement("span");
    mark.className = "invitation-mark";
    mark.textContent = chapter.title.slice(0, 1);
    mark.setAttribute("aria-hidden", "true");
    const name = document.createElement("span");
    name.className = "invitation-name";
    const number = document.createElement("small");
    number.textContent = chapterLabel(index);
    const title = document.createElement("strong");
    title.textContent = chapter.title;
    const role = document.createElement("span");
    role.textContent = chapter.setting;
    name.append(number, title, role);
    if (chapter.teaser) {
      const teaser = document.createElement("span");
      teaser.className = "invitation-teaser";
      teaser.textContent = chapter.teaser;
      name.append(teaser);
    }
    const status = document.createElement("span");
    status.className = "invitation-status";
    status.textContent = unlocked
      ? (inProgress ? "审阅中" : reviewable ? "已结案" : done ? "已结案" : "待审阅")
      : `完成${chapterLabel(index - 1)}解锁`;
    const action = document.createElement("span");
    action.className = "invitation-action";
    action.textContent = unlocked ? "↗" : "";
    action.setAttribute("aria-hidden", "true");
    const meta = document.createElement("span");
    meta.className = "invitation-meta";
    meta.append(status);
    if (unlocked) meta.append(action);
    card.setAttribute("aria-label", unlocked ? `${chapter.title}，${status.textContent}，打开邀约` : `${chapter.title}，完成${chapterLabel(index - 1)}后解锁`);
    card.append(mark, name, meta);
    item.append(card);
    list.append(item);
    return { id: chapter.id, title: chapter.title, unlocked, done, inProgress, reviewable };
  });
  document.getElementById("chapter-progress")!.textContent = `已结案 ${cards.filter(card => card.done).length} / ${cards.length}`;
  const next = cards.find(card => card.unlocked && card.inProgress) ??
    cards.find(card => card.unlocked && !card.done) ?? cards.at(-1);
  if (next) {
    continueLink.href = chapterUrl(next.id);
    continueLabel.textContent = next.inProgress ? `继续审阅 ${next.title}`
      : next.reviewable ? `查看结案 ${next.title}` : `打开${next.title}的邀约`;
    continueLink.hidden = false;
  }
}
