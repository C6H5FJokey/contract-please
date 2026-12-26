import { campaign } from "./chapters.js";
import { openNegotiation } from "./negotiation.js";
import { createPlayback } from "./playback.js";
import { chapterUrl, completeChapter, completedChapters, restoreChapter, saveKey } from "./progress.js";
import type { ChapterEntry, Command, DocumentVersion, GameEvent, Hotspot, Reference, Save } from "./model.js";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing page element: ${id}`);
  return element as T;
};

const ADVANCE_COUNT_KEY = "contract-please:advance-count";

export function mountNegotiation(entry: ChapterEntry) {
  const { chapter, story } = entry;
  const timeline = $("timeline");
  const chat = timeline.closest<HTMLElement>(".chat")!;
  const composer = $("composer");
  const sheet = $("sheet");
  const sheetCue = $("sheet-cue");
  const patienceButton = $<HTMLButtonElement>("patience");
  const patienceHelp = $("patience-help");
  const tabDocs = $<HTMLButtonElement>("tab-docs");
  const tabChat = $<HTMLButtonElement>("tab-chat");
  const board = document.querySelector<HTMLElement>(".board")!;
  const modal = $<HTMLDialogElement>("modal");
  const storageKey = saveKey(chapter.id);
  const chapterIndex = campaign.findIndex(item => item.chapter.id === chapter.id);
  const nextChapter = chapterIndex < 0 ? undefined : campaign[chapterIndex + 1]?.chapter;
  const startOfLog = timeline.firstElementChild!;
  const desktopQuery = matchMedia("(min-width: 761px)");
  const isDesktop = () => desktopQuery.matches;
  const currentFileKey = (id: string, version: number) => `${id}:${version}`;
  const quoteKey = (ref: Reference) => `${ref.document}:${ref.line}`;
  const quoteRef = ({ document, version, line }: Reference): Reference => ({ document, version, line });
  const asThought = (text: string) => `（${text}）`;
  const node = <T extends keyof HTMLElementTagNameMap>(tag: T, className = "", text?: string) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  };
  function button(text: string, handler: () => void, className = "") {
    const result = node("button", className, text);
    result.type = "button";
    result.addEventListener("click", handler);
    return result;
  }

  function load() {
    const saved = restoreChapter(localStorage, entry);
    if (saved) return { ...saved, restored: true };
    return { game: openNegotiation(chapter, story), restored: false, readThrough: undefined };
  }

  function readAdvanceCount() {
    try { return Number(localStorage.getItem(ADVANCE_COUNT_KEY)) || 0; }
    catch { return 0; }
  }
  function bumpAdvanceCount() {
    advanceCount++;
    try { localStorage.setItem(ADVANCE_COUNT_KEY, String(advanceCount)); }
    catch { /* Ignore storage failures. */ }
  }

  let { game, restored, readThrough } = load();
  let view = game.view();
  type Selection = Reference & { text: string; name: string };
  type DeliveredFile = { document: string; version: number; name: string; revised: boolean };
  let delivered: Set<string>, unread: Set<string>, docId: string, docVersion: number | null;
  let picked: Selection | null, reused: Selection[], displayPatience: number;
  let waitRow: HTMLButtonElement | undefined, resultRow: HTMLElement | undefined;
  let latestLineEl: HTMLElement | undefined, inlineContinueEl: HTMLButtonElement | undefined;
  let showPlan = false;
  let selectedSpot: Hotspot | undefined;
  let playing = false;
  let playbackPause: { kind: "line" | "files"; through: number; resolve: () => void } | undefined;
  let reviewRequested: "finish" | "files" | undefined;
  let batchFiles: DeliveredFile[] = [];
  let visitedTopics = new Set<string>();
  let deskCueShown = false;
  let deskCueTimer: ReturnType<typeof setTimeout> | undefined;
  let nudgeTimer: ReturnType<typeof setTimeout> | undefined;
  let advanceCount = readAdvanceCount();
  const speakers = new Set<string>();
  const speakerContact = (id = chapter.defaultSpeaker) => id ? chapter.speakers?.[id] ?? chapter.contact : chapter.contact;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

  for (const [id, label] of Object.entries({
    "case-title": chapter.title, "case-setting": chapter.setting,
    avatar: chapter.contact.mark, contact: chapter.contact.name, "contact-role": chapter.contact.role,
  })) $(id).textContent = label;

  function setPatienceHelp(open: boolean) {
    patienceHelp.hidden = !open;
    patienceButton.setAttribute("aria-expanded", String(open));
  }
  patienceButton.addEventListener("click", event => {
    event.stopPropagation();
    setPatienceHelp(patienceHelp.hidden);
  });
  document.addEventListener("click", event => {
    if (!patienceHelp.hidden && event.target instanceof Node && !patienceButton.parentElement?.contains(event.target)) {
      setPatienceHelp(false);
    }
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !patienceHelp.hidden) {
      setPatienceHelp(false);
      patienceButton.focus();
    }
  });

  function switchPane(pane: "docs" | "chat") {
    board.dataset.pane = pane;
    tabDocs.setAttribute("aria-pressed", String(pane === "docs"));
    tabChat.setAttribute("aria-pressed", String(pane === "chat"));
    updatePaneCues();
  }
  tabDocs.addEventListener("click", () => switchPane("docs"));
  tabChat.addEventListener("click", () => switchPane("chat"));

  function updatePaneCues() {
    if (view.proof && !playing && !picked) tabDocs.dataset.cue = "待圈选";
    else if (unread.size > 0) tabDocs.dataset.cue = "新文件";
    else if (view.review?.choosing && !playing) tabDocs.dataset.cue = "选条款";
    else delete tabDocs.dataset.cue;

    if (playing && playbackPause?.kind === "line") tabChat.dataset.cue = "继续";
    else if (view.proof && !playing && picked) tabChat.dataset.cue = "去确认";
    else delete tabChat.dataset.cue;
  }

  function refreshVisitedTopics() {
    visitedTopics = new Set();
    for (const command of game.save().commands) {
      if (command.type !== "openTopic") continue;
      if (command.from === "clause" && Object.hasOwn(chapter.clauseTopics, command.id)) {
        visitedTopics.add(chapter.clauseTopics[command.id]);
      } else if (command.from === "hotspot") {
        const topicId = chapter.floorPlan?.hotspots.find(spot => spot.id === command.id)?.topic;
        if (topicId) visitedTopics.add(topicId);
      }
    }
  }

  const atBottom = () => timeline.scrollHeight - timeline.clientHeight - timeline.scrollTop < 46;
  const scrollToEnd = () => { timeline.scrollTop = timeline.scrollHeight; };
  function log(element: HTMLElement) {
    const follow = atBottom();
    timeline.append(element);
    if (follow) scrollToEnd();
  }

  function clearInlineContinue() {
    latestLineEl?.classList.remove("awaiting-next");
    inlineContinueEl?.remove();
    inlineContinueEl = undefined;
  }

  function showInlineContinue() {
    clearInlineContinue();
    latestLineEl?.classList.add("awaiting-next");
    const label = advanceCount < 3 ? "点击此处或按空格继续 ▾" : "继续 ▾";
    inlineContinueEl = button(label, resumePlayback, "inline-continue");
    inlineContinueEl.setAttribute("aria-label", "继续下一句");
    log(inlineContinueEl);
    scrollToEnd();
  }

  function nudgeProgression() {
    if (!playing || playbackPause?.kind !== "line") return;
    clearTimeout(nudgeTimer);
    inlineContinueEl?.classList.remove("nudge");
    const bar = composer.querySelector<HTMLElement>(".advance-bar");
    bar?.classList.remove("nudge");
    void timeline.offsetWidth;
    inlineContinueEl?.classList.add("nudge");
    bar?.classList.add("nudge");
    announce("请先点击对话区或按空格读完开场台词。");
    nudgeTimer = setTimeout(() => {
      inlineContinueEl?.classList.remove("nudge");
      bar?.classList.remove("nudge");
    }, 600);
  }

  sheet.addEventListener("click", event => {
    if (!playing || playbackPause?.kind !== "line") return;
    if (event.target instanceof Element && event.target.closest("button, a, select")) return;
    nudgeProgression();
  });

  function visibleFiles() {
    return view.documents.filter(file => delivered.has(currentFileKey(file.id, file.version)));
  }

  function openFile(id: string, version: number | null = null, switchToDocs = true) {
    const files = visibleFiles().filter(file => file.id === id);
    const latest = files.at(-1);
    if (!latest) return;
    showPlan = false;
    docId = id;
    docVersion = version === latest.version ? null : version;
    unread.delete(id);
    if (switchToDocs) switchPane("docs");
    renderDocuments(true);
    if (playbackPause?.kind === "files" || view.review?.choosing) renderComposer();
    updatePaneCues();
  }

  function locateFile(id: string, line?: string) {
    openFile(id);
    if (line) {
      const target = Array.from(sheet.querySelectorAll<HTMLElement>("[data-line]")).find(item => item.dataset.line === line);
      target?.scrollIntoView({ block: "nearest" });
    }
  }

  function renderSheetCue() {
    const reviewingFiles = playbackPause?.kind === "files";
    if (view.proof && !playing) {
      sheetCue.hidden = false;
      sheetCue.className = "sheet-cue proof-mode";
      sheetCue.textContent = picked
        ? (isDesktop() ? "已圈选这句原文，可在右侧确认，或点其他句子改选。" : "已圈选这句原文，点下方按钮确认，或点其他句子改选。")
        : "取证中：点击下方任意一句原文以圈选，上方标签可切换其他文件。";
      return;
    }
    if (reviewingFiles && batchFiles.length > 1) {
      sheetCue.hidden = false;
      sheetCue.className = "sheet-cue";
      sheetCue.textContent = `本次共收到 ${batchFiles.length} 份文件，上方带红点的标签都可切换翻看。`;
      return;
    }
    sheetCue.hidden = true;
    sheetCue.textContent = "";
  }

  function updateQuotes() {
    const confirmed = view.proof?.confirmed ?? [];
    sheet.querySelectorAll<HTMLButtonElement>("[data-quote]").forEach(element => {
      const isPicked = picked && quoteKey(picked) === element.dataset.quote &&
        picked.version === Number(element.dataset.version);
      const used = confirmed.find(ref => quoteKey(ref) === element.dataset.quote);
      element.setAttribute("aria-pressed", String(Boolean(isPicked || used?.version === Number(element.dataset.version))));
      element.disabled = Boolean(used);
    });
    const footer = $("doc-footer");
    const reviewingFiles = playbackPause?.kind === "files";
    footer.classList.toggle("file-review", reviewingFiles);
    footer.hidden = !reviewingFiles && (!view.proof || playing);
    footer.replaceChildren();
    if (reviewingFiles) {
      footer.append(button("看完了，继续", resumePlayback, "primary mobile-only"));
    } else if (!footer.hidden && view.proof) {
      const stepIndex = confirmed.length + 1;
      const isLast = stepIndex === view.proof.count;
      const statusText = picked
        ? `已选第 ${stepIndex} 句`
        : (view.proof.count > 1 ? `请点选第 ${stepIndex} / ${view.proof.count} 句原文` : "请点选一句原文");
      footer.append(node("span", "", statusText));
      const actions = node("div", "doc-footer-actions mobile-only");
      actions.append(button("返回交涉", () => { switchPane("chat"); scrollToEnd(); }, "quiet"));
      if (picked) {
        const currentPicked = picked;
        actions.append(button(isLast ? "发出对照" : "确认这句", () => {
          dispatch({ type: "cite", ref: quoteRef(currentPicked) });
        }, "primary"));
      }
      footer.append(actions);
    }
    const needsQuote = Boolean(view.proof && !playing && !picked);
    sheet.classList.toggle("quote-target", needsQuote);
    renderSheetCue();
    updatePaneCues();
  }

  function pickQuote(quote: Selection | null) {
    picked = quote;
    updateQuotes();
    renderComposer();
  }

  function focusQuotation() {
    if (showPlan) openFile(chapter.contract);
    switchPane("docs");
    sheet.classList.add("quote-target");
    const lines = [...sheet.querySelectorAll<HTMLButtonElement>(".quote-line:enabled")];
    const bounds = sheet.getBoundingClientRect();
    const target = lines.find(line => {
      const box = line.getBoundingClientRect();
      return box.top >= bounds.top && box.bottom <= bounds.bottom;
    }) ?? lines[0];
    if (target) {
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: "nearest", inline: "nearest" });
    } else sheet.focus({ preventScroll: true });
  }

  function previousTexts(versions: DocumentVersion[], current: DocumentVersion) {
    type LineVersion = { text: string; version: number };
    const history = new Map<string, LineVersion[]>();
    const previous = new Map<string, LineVersion>();
    for (const version of versions) {
      for (const { lines } of version.sections) {
        for (const line of lines) {
          const old = previous.get(line.id);
          if (old && old.text !== line.text) {
            const replaced = history.get(line.id) ?? [];
            replaced.push(old);
            history.set(line.id, replaced);
          }
          previous.set(line.id, { text: line.text, version: version.version });
        }
      }
      if (version === current) break;
    }
    return history;
  }

  function openPlan() {
    showPlan = true;
    switchPane("docs");
    renderDocuments(true);
    if (view.review?.choosing) renderComposer();
  }

  function renderFloorPlan() {
    const plan = chapter.floorPlan;
    if (!plan) return;
    const paper = node("article", "paper");
    paper.append(node("h3", "", "户型图"));
    const map = node("div", "floor-plan");
    const picture = node("img");
    picture.src = plan.image;
    picture.alt = plan.alt;
    map.append(picture);
    const spot = selectedSpot;
    const info = node("div", "inspection");
    for (const point of plan.hotspots) {
      const mark = button(point.label, () => {
        selectedSpot = point;
        if (!view.review.clues.includes(point.id) && view.review.choosing && !playing) {
          dispatch({ type: "investigate", id: point.id });
        } else {
          renderFloorPlan();
        }
        sheet.querySelector<HTMLElement>(".inspection")?.focus({ preventScroll: true });
      }, "hotspot");
      mark.style.left = `${point.x}%`;
      mark.style.top = `${point.y}%`;
      mark.setAttribute("aria-pressed", String(point.id === spot?.id));
      mark.disabled = !view.review.clues.includes(point.id) && (!view.review.choosing || playing);
      map.append(mark);
    }
    paper.append(map, info);
    if (spot && view.review.clues.includes(spot.id)) {
      info.tabIndex = -1;
      info.append(node("p", "", asThought(spot.observation)));
      if (spot.topic && view.review.choosing && !playing) {
        info.append(button("就这处问房东", () => dispatch({ type: "openTopic", from: "hotspot", id: spot.id }), "primary"));
      }
    }
    sheet.replaceChildren(paper);
  }

  function renderDocuments(resetScroll = false) {
    const scroll = sheet.scrollTop;
    const available = visibleFiles();
    const tabs = $("file-tabs");
    const files = [...new Map(available.map(file => [file.id, file])).values()];
    $("doc-count").textContent = `${files.length} 份文件`;
    tabs.replaceChildren(...files.map(file => {
      const tab = button(file.name, () => openFile(file.id), "file-tab");
      tab.setAttribute("aria-pressed", String(!showPlan && docId === file.id));
      if (unread.has(file.id)) tab.classList.add("unread");
      return tab;
    }));
    if (chapter.floorPlan) {
      const tab = button("户型图", () => openPlan(), "file-tab");
      tab.setAttribute("aria-pressed", String(showPlan));
      tabs.append(tab);
      if (showPlan) {
        renderFloorPlan();
        sheet.scrollTop = resetScroll ? 0 : scroll;
        updateQuotes();
        return;
      }
    }
    let versions = available.filter(file => file.id === docId);
    if (!versions.length && files.length) {
      docId = files[0].id;
      docVersion = null;
      versions = available.filter(file => file.id === docId);
      tabs.querySelectorAll<HTMLButtonElement>(".file-tab").forEach((tab, index) => {
        tab.setAttribute("aria-pressed", String(files[index]?.id === docId));
      });
    }
    const latest = versions.at(-1);
    const current = versions.find(file => file.version === docVersion) ?? latest;
    if (!current) return;
    const replaced = previousTexts(versions, current);
    const heading = node("div", "sheet-heading");
    const caption = node("div");
    caption.append(node("p", "eyebrow", current.detail), node("h3", "", current.name));
    heading.append(caption);
    if (versions.length > 1) {
      const select = node("select", "version");
      select.setAttribute("aria-label", "文件版本");
      for (const version of versions.slice().reverse()) {
        const option = node("option", "", `第 ${version.version} 版（${version === latest ? "当前" : "旧稿"}）`);
        option.value = String(version.version);
        option.selected = version === current;
        select.append(option);
      }
      select.addEventListener("change", () => openFile(docId, Number(select.value)));
      heading.append(select);
    } else heading.append(node("span", "version", "第 1 版"));
    const content = node("article", "paper");
    content.append(heading);
    for (const section of current.sections) {
      const block = node("section", "term");
      const topic = current.id === chapter.contract && current === latest
        ? view.review.topics.find(item => section.id && item.id === chapter.clauseTopics[section.id])
        : undefined;
      const sectionHeading = node("h4", topic ? "topic-heading" : "", topic ? undefined : section.label);
      if (topic) {
        const visited = visitedTopics.has(topic.id);
        if (section.id && view.review.choosing && !playing) {
          const id = section.id;
          const start = button("", () => {
            sheet.classList.remove("desk-cue");
            dispatch({ type: "openTopic", from: "clause", id });
          }, `topic-start${visited && !topic.amended ? " visited" : ""}`);
          const indicators = node("span", "topic-indicators");
          if (topic.amended) indicators.append(node("span", "topic-indicator amended", "已改稿"));
          else if (visited) indicators.append(node("span", "topic-indicator visited-tag", "已问过"));
          const cta = node("span", `topic-indicator topic-cta${visited || topic.amended ? " subtle" : ""}`,
            topic.amended || visited ? "继续谈 →" : "从这条谈 →");
          indicators.append(cta);
          start.append(node("span", "", section.label), indicators);
          sectionHeading.append(start);
        } else {
          sectionHeading.append(node("span", "", section.label));
          const indicators = node("span", "topic-indicators");
          if (topic.amended) indicators.append(node("span", "topic-indicator amended", "已改稿"));
          else if (visited && topic.id !== view.review.activeTopic) indicators.append(node("span", "topic-indicator visited-tag", "已问过"));
          if (topic.id === view.review.activeTopic) indicators.append(node("span", "topic-indicator active-tag", "正在谈"));
          sectionHeading.append(indicators);
        }
      }
      block.append(sectionHeading);
      for (const line of section.lines) {
        const paragraph = node("div", "document-line");
        paragraph.dataset.line = line.id;
        const edits = replaced.get(line.id);
        if (edits) {
          for (const old of edits) {
            const deleted = node("p", "deleted-line");
            deleted.append(node("span", "revision-label", `第 ${old.version} 版（已替换）`),
              node("del", "", old.text));
            paragraph.append(deleted);
          }
        }
        if (view.proof && !playing) {
          const ref = { document: current.id, version: current.version, line: line.id, text: line.text, name: current.name };
          const key = quoteKey(ref);
          const control = button(line.text, () => {
            pickQuote(picked && quoteKey(picked) === key && picked.version === current.version ? null : ref);
          }, "quote-line");
          control.dataset.quote = key;
          control.dataset.version = String(current.version);
          if (edits) control.classList.add("revised-line");
          paragraph.append(control);
        } else if (edits) {
          const revised = node("p", "revised-line");
          revised.append(node("ins", "", line.text));
          paragraph.append(revised);
        } else paragraph.append(node("p", "", line.text));
        block.append(paragraph);
      }
      content.append(block);
    }
    if (current.id === chapter.signing?.directory && current === latest) {
      const versionsSection = node("section", "term");
      versionsSection.append(node("h4", "", "本次签署所用版本"));
      versionsSection.append(signingFileList([chapter.contract, ...chapter.signing.attachments]));
      content.append(versionsSection);
    }
    sheet.replaceChildren(content);
    sheet.scrollTop = resetScroll ? 0 : scroll;
    updateQuotes();
  }

  function announce(text: string) { $("announce").textContent = text; }

  function renderPatience() {
    patienceButton.setAttribute("aria-label", `对方耐心 ${displayPatience} / ${view.maxPatience}，点按查看说明`);
    const segments = node("span", "patience-segments");
    segments.setAttribute("aria-hidden", "true");
    for (let index = 0; index < view.maxPatience; index++) {
      segments.append(node("span", index < displayPatience ? "full" : "empty"));
    }
    const hint = node("span", "patience-info-mark", "?");
    hint.setAttribute("aria-hidden", "true");
    patienceButton.replaceChildren(node("span", "minor", "耐心"), segments, hint);
  }

  function renderEvent(event: GameEvent, text = "text" in event ? event.text : undefined, replay = false) {
    let row: HTMLElement | undefined;
    if (event.kind === "message") {
      const own = event.who === "player";
      row = node("article", `message ${own ? "own" : "incoming"}`);
      if (event.speaker) speakers.add(event.speaker);
      const contact = speakerContact(event.speaker);
      const label = own ? "你" : chapter.speakers ? `${contact.name}（${contact.role}）` : contact.name;
      row.append(node("p", "speaker", label));
      const bubble = node("p", "bubble", text);
      row.append(bubble);
      latestLineEl = bubble;
      log(row);
      if (text !== event.text) bubble.classList.add("streaming");
      return (updated: string) => {
        const follow = atBottom();
        bubble.textContent = updated;
        if (updated === event.text) bubble.classList.remove("streaming");
        if (follow) scrollToEnd();
      };
    }
    if (event.kind === "file") {
      for (const version of view.documents) {
        if (version.id === event.document && version.version <= event.version) {
          delivered.add(currentFileKey(version.id, version.version));
        }
      }
      if (!replay) {
        batchFiles.push({ document: event.document, version: event.version, name: event.name, revised: event.revised });
        if (isDesktop() && batchFiles.length === 1) {
          showPlan = false;
          docId = event.document;
          docVersion = null;
          unread.delete(event.document);
        } else if (event.document !== docId || !isDesktop()) {
          unread.add(event.document);
        }
      }
      row = node("div", "file-message");
      const attachment = button("", () => openFile(event.document, event.version), "file-card");
      const info = node("span", "file-info");
      info.append(node("strong", "", event.name), node("small", "", `${event.revised ? "书面改稿" : "新文件"}（第 ${event.version} 版）`));
      const icon = node("span", "file-icon", event.revised ? "改" : "件");
      icon.setAttribute("aria-hidden", "true");
      attachment.append(icon, info, node("span", "file-open", "打开 →"));
      row.append(attachment);
      if (!replay) {
        const autoOpened = isDesktop() && batchFiles.length === 1;
        renderDocuments(autoOpened);
        if (autoOpened && event.revised) {
          sheet.querySelector<HTMLElement>(".revised-line")?.scrollIntoView({ block: "center" });
        }
        announce(`${event.revised ? "收到改稿" : "收到文件"}：${event.name}`);
      }
    } else if (event.kind === "submission") {
      if (event.harmless) {
        row = node("article", "submission harmless");
        const heading = node("div", "submission-heading");
        heading.append(node("strong", "", "随身物件"),
          node("span", "result-tag harmless", "小插曲 · 不扣耐心"));
        row.append(heading);
        for (const quote of event.quotes) {
          const item = node("blockquote");
          item.append(node("cite", "", quote.name), node("p", "", quote.text));
          row.append(item);
        }
      } else {
        row = node("article", "submission");
        const heading = node("div", "submission-heading");
        const reuse = button("沿用这组引文", () => {
          if (playing || !view.proof) return;
          reused = event.quotes;
          pickQuote(nextReused());
          scrollToEnd();
        }, "text-action reuse");
        heading.append(node("strong", "", "原文对照"),
          node("span", `result-tag ${event.accepted ? "matched" : ""}`, event.accepted ? "对照成立" : "对照未成立"),
          reuse);
        row.append(heading);
        if (event.claim) {
          const item = node("blockquote");
          item.append(node("cite", "", `${speakerContact(event.speaker).name}刚才的原话`), node("p", "", event.claim));
          row.append(item);
        }
        for (const quote of event.quotes) {
          const item = node("blockquote");
          item.append(node("cite", "", `${quote.name}（第 ${quote.version} 版）`), node("p", "", quote.text));
          row.append(item);
        }
      }
    } else if (event.kind === "setback") {
      displayPatience = event.patience;
      if (!replay) renderPatience();
      row = node("p", "log-note setback", event.counter === "wrong" ? "这句没对上，对方耐心减 1" : "谈僵了，对方耐心减 1");
    } else if (event.kind === "amendment") {
      displayPatience += event.recovered;
      if (!replay) renderPatience();
      row = node("p", "log-note amendment", `已收到改稿「${event.title}」${event.recovered ? "，耐心恢复 1 点" : ""}`);
    } else if (event.kind === "thought") {
      row = node("p", "thought", event.text);
      latestLineEl = row;
    } else if (event.kind === "discovery") {
      row = node("p", "thought", asThought(event.text));
      latestLineEl = row;
    } else if (event.kind === "locate") {
      if (!replay) locateFile(event.document, event.line);
    } else if (event.kind === "review") {
      if (!replay) reviewRequested = event.mode;
    }
    if (row) log(row);
    return undefined;
  }

  function renderWaiting(text?: string) {
    waitRow?.remove();
    waitRow = undefined;
    if (text) {
      waitRow = button(text, () => playback.skip(), "waiting");
      waitRow.setAttribute("aria-label", `${text} 点按立即显示`);
      log(waitRow);
    }
  }

  const playback = createPlayback({
    show: renderEvent,
    waiting: renderWaiting,
    waitForNextLine(event) {
      announce(event.text);
      return pausePlayback("line", event.id);
    },
    reviewFiles(event) {
      announce("文件已送达。看完后继续。");
      return pausePlayback("files", event.id);
    },
    reduced: () => reduceMotion.matches,
    onIdle() {
      clearInlineContinue();
      batchFiles = [];
      playing = false;
      readThrough = view.events.at(-1)?.id ?? 0;
      saveProgress();
      if (view.phase === "ended") completeChapter(localStorage, chapter.id);
      displayPatience = view.patience;
      sync();
      if (view.review?.choosing && visitedTopics.size === 0 && !deskCueShown) {
        deskCueShown = true;
        clearTimeout(deskCueTimer);
        sheet.classList.add("desk-cue");
        deskCueTimer = setTimeout(() => sheet.classList.remove("desk-cue"), 1600);
      }
      const last = view.events.at(-1);
      if (last?.kind === "thought" || (last?.kind === "message" && last.who === "contact")) announce(last.text);
      if (reviewRequested) {
        const mode = reviewRequested;
        reviewRequested = undefined;
        if (mode === "finish") showFinishDialog();
        else confirm("当前签署文件", "已收到的文件列出现行版本。", [], reviewSummary());
      }
    },
  });

  chat.addEventListener("click", event => {
    if (!playing || playbackPause?.kind === "files" || !(event.target instanceof Element) ||
        event.target.closest("button, a, input, select, textarea, summary, .patience-wrap")) return;
    if (window.getSelection()?.isCollapsed === false) return;
    resumePlayback();
  });

  window.addEventListener("keydown", event => {
    if (!playing || playbackPause?.kind === "files" || modal.open) return;
    if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
    if (event.key !== " " && event.key !== "Enter") return;
    const active = document.activeElement;
    if (active instanceof Element &&
        active.closest("button, a, input, select, textarea, summary, [contenteditable]") &&
        !active.classList.contains("inline-continue") &&
        !active.classList.contains("advance-bar")) {
      return;
    }
    event.preventDefault();
    resumePlayback();
  });

  function saveProgress() {
    try { localStorage.setItem(storageKey, JSON.stringify({ ...game.save(), readThrough } satisfies Save)); }
    catch { /* Play continues without storage. */ }
  }

  function pausePlayback(kind: "line" | "files", through: number) {
    return new Promise<void>(resolve => {
      playbackPause = { kind, through, resolve };
      if (kind === "line") showInlineContinue();
      renderComposer();
      updateQuotes();
    });
  }

  function resumePlayback() {
    if (!playbackPause) {
      playback.skip();
      return;
    }
    const { kind, through, resolve } = playbackPause;
    playbackPause = undefined;
    if (kind === "line") {
      clearInlineContinue();
      bumpAdvanceCount();
    }
    readThrough = through;
    saveProgress();
    if (kind === "files") {
      batchFiles = [];
      switchPane("chat");
      updateQuotes();
    }
    renderComposer();
    updatePaneCues();
    scrollToEnd();
    resolve();
  }

  function availableReuse() {
    const proof = view.proof;
    if (!proof) return [];
    return reused.filter(quote => !proof.confirmed.some(ref => quoteKey(ref) === quoteKey(quote)));
  }

  function nextReused() {
    if (!view.proof) return null;
    const available = availableReuse();
    return (reused.length === view.proof.count || available.length === 1) ? available[0] ?? null : null;
  }

  function dispatch(command: Command, previous: Selection | null = null) {
    if (playing) return;
    const wasChoosing = view.review?.choosing;
    const delta = game.act(command);
    if (!delta) return;
    view = game.view();
    refreshVisitedTopics();
    if (command.type === "cite") picked = nextReused();
    else if (command.type === "revise") picked = previous;
    if (!view.proof) {
      picked = null;
      reused = [];
    }
    if (!wasChoosing && view.review?.choosing) {
      docId = chapter.contract;
      docVersion = null;
      showPlan = false;
    }
    if (command.type === "continue") displayPatience = view.patience;
    saveProgress();
    playing = true;
    batchFiles = [];
    if (command.type !== "investigate") switchPane("chat");
    sync();
    scrollToEnd();
    void playback.play(delta);
  }

  function renderComposer() {
    const reviewingFiles = playbackPause?.kind === "files";
    chat.classList.toggle("can-advance", playing && !reviewingFiles);
    if (reviewingFiles) {
      const firstUnread = batchFiles.find(file => unread.has(file.document));
      const revised = batchFiles.some(file => file.revised);
      const row = node("div", "review-actions");
      let hint: string;
      if (!isDesktop() && firstUnread) {
        hint = revised ? "收到书面改稿，先翻看修改内容再继续。" : "收到新文件，先打开看看再继续。";
        row.append(
          button(`打开《${firstUnread.name}》`, () => openFile(firstUnread.document, firstUnread.version), "primary"),
          button("先不看，继续", resumePlayback, "quiet"),
        );
      } else {
        hint = batchFiles.length > 1
          ? `共收到 ${batchFiles.length} 份文件，已在左侧摊开，上方带红点的标签都可翻看。`
          : revised
            ? "改稿已在左侧摊开，核对完红线修改后再继续。"
            : "新文件已在左侧摊开，读完后点下方继续。";
        row.append(button("看完了，继续", resumePlayback, "primary"));
      }
      composer.replaceChildren(node("p", "minor", hint), row);
      scrollToEnd();
      return;
    }
    if (playing) {
      const waitingNext = playbackPause?.kind === "line";
      const bar = button("", resumePlayback, `advance-bar ${waitingNext ? "primary" : "quiet"}`);
      const text = node("span", "", waitingNext ? "继续 ▾" : "跳过打字，立即显示");
      bar.append(text);
      if (waitingNext) {
        const keyHint = node("span", "key-hint", "按空格或点对话区");
        keyHint.setAttribute("aria-hidden", "true");
        bar.append(keyHint);
      }
      composer.replaceChildren(bar);
      return;
    }
    composer.replaceChildren();
    const addAction = (text: string, command: Command, style = "reply") => composer.append(button(text, () => dispatch(command), style));
    if (view.phase === "refused") {
      addAction("请求继续谈（耐心恢复到满格）", { type: "continue" });
      addAction("算了，放弃这份合同", { type: "finish", result: "leave" });
    } else if (view.phase === "ended") {
      composer.append(button("查看当前合同", () => openFile(chapter.contract), "reply"));
      const row = node("div", "review-actions");
      row.append(button("返回首页", () => { location.href = "./"; }, "quiet"));
      if (nextChapter) row.append(button(`进入下一章：${nextChapter.title}`, () => {
        location.href = chapterUrl(nextChapter.id);
      }, "primary"));
      composer.append(row);
    } else if (view.proof) {
      renderProof();
    } else if (view.review?.choosing) {
      const contractName = chapter.documents[chapter.contract]?.name ?? "合同";
      const viewingContract = !showPlan && docId === chapter.contract;
      const targetName = chapter.speakers ? "群里" : chapter.contact.name;
      if (viewingContract) {
        composer.append(node("p", "desk-guide desktop-only",
          `← 在左侧《${contractName}》点任意一条「从这条谈」，向${targetName}开口提问。`));
      }
      const row = node("div", "review-actions");
      if (!viewingContract) {
        row.append(button(`切回《${contractName}》选条款`, () => {
          openFile(chapter.contract);
          sheet.focus({ preventScroll: true });
        }, "primary"));
      } else {
        row.append(button(`打开《${contractName}》选条款 →`, () => {
          openFile(chapter.contract);
          sheet.focus({ preventScroll: true });
        }, "primary mobile-only"));
      }
      if (chapter.floorPlan) row.append(button("查看户型图", openPlan, "quiet"));
      if (view.amendments.length) row.append(button("核对完毕，决定签不签", showFinishDialog, "quiet"));
      if (row.childElementCount) composer.append(row);
    } else if (view.choices.length || view.review?.canEndTopic) {
      for (const [index, choice] of view.choices.entries()) {
        const reply = button("", () => dispatch({ type: "choose", id: choice.id }), "reply");
        const number = node("span", "reply-num", String(index + 1).padStart(2, "0"));
        number.setAttribute("aria-hidden", "true");
        reply.append(number, node("span", "", choice.text));
        composer.append(reply);
      }
      if (view.review?.canEndTopic) {
        addAction("先聊到这，回合同看看", { type: "endTopic" }, "quiet end-topic");
      }
    } else {
      composer.append(button("核对完毕，决定签不签", showFinishDialog, "primary"));
    }
    composer.scrollTop = 0;
  }

  function renderProof() {
    if (!view.proof) return;
    const { confirmed, count, defer, canSubmit, minQuotes, claim, speaker } = view.proof;
    const header = node("div", "proof-header");
    const kickerText = claim
      ? "找出能反驳这句话的原文"
      : count === 1
        ? "从左侧文件圈选一句原文"
        : minQuotes && minQuotes < count
          ? `圈选相互矛盾的原文（至少 ${minQuotes} 句）`
          : `圈选 ${count} 句相互矛盾的原文`;
    header.append(node("p", "proof-kicker", kickerText));
    const focusBtn = button(showPlan ? "切回文件" : "去文件圈选", focusQuotation,
      showPlan ? "quiet" : "quiet mobile-only");
    header.append(focusBtn);
    composer.append(header);

    if (claim) {
      const anchor = node("div", "proof-claim");
      anchor.append(node("span", "proof-claim-label", `${speakerContact(speaker).name}刚才说`),
        node("p", "", `「${claim}」`));
      composer.append(anchor);
    }

    const slots = node("div", "proof-slots");
    for (let index = 0; index < count; index++) {
      const done = confirmed[index];
      if (done) {
        const entry = button("", () => dispatch({ type: "revise", index }, done), "quote-chip confirmed");
        const top = node("span", "quote-chip-head");
        top.append(node("span", "", `${done.name}（第 ${done.version} 版）`), node("span", "quote-chip-edit", "更换"));
        entry.append(top, node("span", "quote-chip-text", done.text));
        entry.title = `点击更换第 ${index + 1} 句`;
        slots.append(entry);
      } else if (index === confirmed.length) {
        if (picked) {
          const quote = node("div", "picked-quote");
          quote.append(node("div", "", `${picked.name}（第 ${picked.version} 版）`), node("p", "", picked.text));
          quote.append(button("取消圈选", () => pickQuote(null), "text-action"));
          slots.append(quote);
        } else {
          const empty = node("div", "proof-slot-empty");
          const label = count > 1 ? `第 ${index + 1} 句待圈选` : "待圈选原文";
          const tip = isDesktop()
            ? "点击左侧文件里的任意一句原文（可切换顶部其他文件）"
            : "点上方「去文件圈选」，在文件里点一句原文";
          empty.append(node("strong", "", label), node("span", "", tip));
          slots.append(empty);
        }
      } else {
        const pending = node("div", "proof-slot-pending");
        const optional = minQuotes !== undefined && index >= minQuotes;
        pending.append(node("span", "", `第 ${index + 1} 句`),
          node("span", "minor", optional ? "可补充，也可直接对照" : "确认上一句后再选"));
        slots.append(pending);
      }
    }
    composer.append(slots);

    const alternatives = availableReuse().filter(quote => !picked || quoteKey(picked) !== quoteKey(quote) || picked.version !== quote.version);
    if (alternatives.length) {
      const reuse = node("details", "reused-quotes");
      reuse.append(node("summary", "", "从刚才的记录里选"));
      for (const quote of alternatives) reuse.append(button(quote.text, () => pickQuote(quote), "quote-chip"));
      composer.append(reuse);
    }
    const row = node("div", "proof-actions");
    const submitLabel = confirmed.length + 1 === count ? "发出对照" : "确认这句，选下一句";
    const submit = button(submitLabel, () => {
      if (picked) dispatch({ type: "cite", ref: quoteRef(picked) });
    }, "primary");
    submit.disabled = !picked;
    row.append(button(defer, () => dispatch({ type: "defer" }), "quiet"));
    if (canSubmit) row.append(button("直接发出对照", () => dispatch({ type: "submitProof" }), picked ? "quiet" : "primary"));
    if (picked || !canSubmit) row.append(submit);
    composer.append(row);
  }

  function renderResult() {
    if (playing || view.phase !== "ended" || !view.outcome || resultRow) return;
    const ending = chapter.endings[view.outcome];
    resultRow = node("article", "ending");
    resultRow.append(node("p", "eyebrow", "交涉结案"), node("h3", "", ending.title), node("p", "", asThought(ending.detail)));
    const counts = node("dl", "counts");
    for (const [label, value] of [
      ["书面修改", view.amendments.length], ["举证失误", view.stats.wrong],
      ["交涉僵局", view.stats.deadlocks], ["续关", view.stats.continues],
    ]) {
      const stat = node("div");
      stat.append(node("dt", "", String(label)), node("dd", "", String(value)));
      counts.append(stat);
    }
    resultRow.append(counts);
    for (const [id, amendment] of Object.entries(chapter.amendments)) {
      const applied = view.amendments.includes(id);
      const item = node("section", "recap");
      item.append(node("h4", "", `${applied ? "已改稿" : "未修改"}：${amendment.title}`),
        node("p", "", asThought(applied ? amendment.edited : amendment.open)), node("p", "minor", asThought(amendment.lesson)));
      if (view.outcome === "sign") {
        const available = visibleFiles();
        for (const ref of amendment.recap ?? []) {
          const doc = available.filter(file => file.id === ref.document).at(-1);
          if (doc) item.append(button(`回看《${doc.name}》`, () => locateFile(doc.id, ref.line), "text-action"));
        }
      }
      resultRow.append(item);
    }
    if (chapter.source) {
      const source = node("a", "source", chapter.source.title);
      source.href = chapter.source.url;
      source.target = "_blank";
      source.rel = "noopener noreferrer";
      resultRow.append(source);
    }
    log(resultRow);
  }

  function sync() {
    const follow = atBottom();
    refreshVisitedTopics();
    renderPatience();
    renderDocuments();
    renderComposer();
    renderResult();
    const topic = view.review?.topics.find(item => item.id === view.review.activeTopic);
    const participants = chapter.speakers ? [
      speakerContact().name, ...Array.from(speakers, id => speakerContact(id).name),
    ].join("、") : chapter.contact.role;
    $("contact-role").textContent = topic ? `正在谈：${topic.label}` : participants;
    board.classList.toggle("can-reuse", Boolean(view.proof) && !playing);
    const finishBtn = $<HTMLButtonElement>("finish");
    finishBtn.hidden = view.phase !== "active";
    finishBtn.disabled = playing;
    finishBtn.classList.toggle("ready", view.amendments.length > 0 && Boolean(view.review?.choosing) && !playing);
    $<HTMLButtonElement>("restart").disabled = playing;
    updatePaneCues();
    if (follow) scrollToEnd();
  }

  function confirm(title: string, detail: string, actions: [string, () => void, string][], summary?: HTMLElement, returnToContract = false) {
    const heading = node("h2", "", title);
    heading.id = "modal-title";
    heading.tabIndex = -1;
    const controls = node("div", "modal-actions");
    const cancel = button(returnToContract ? "回去继续核对" : "返回", () => {
      modal.close();
      if (returnToContract) openFile(chapter.contract);
    }, "quiet");
    controls.append(cancel);
    for (const [label, action, style] of actions) {
      controls.append(button(label, () => { modal.close(); action(); }, style));
    }
    modal.replaceChildren(heading, node("p", "", detail), controls);
    if (summary) modal.insertBefore(summary, controls);
    modal.showModal();
    heading.focus();
  }

  function showFinishDialog() {
    confirm("现在结束审阅？", "签署以当前书面版本为准。还没写进合同的口头答复不会改变条款。", [
      ["放弃合同", () => dispatch({ type: "finish", result: "leave" }), "quiet"],
      ["签署当前版本", () => dispatch({ type: "finish", result: "sign" }), "primary"],
    ], chapter.signing ? reviewSummary() : undefined, Boolean(chapter.signing));
  }

  function reviewSummary() {
    const list = node("ul", "signing-summary");
    const files = visibleFiles();
    const current = (id: string) => files.filter(file => file.id === id).at(-1);
    for (const section of current(chapter.contract)?.sections ?? []) {
      const entry = node("li");
      entry.append(node("strong", "", section.label));
      entry.append(...section.lines.map(line => node("p", "", line.text)));
      list.append(entry);
    }
    for (const { document, lines } of chapter.signing?.highlights ?? []) {
      const file = current(document);
      const entry = node("li");
      entry.append(node("strong", "", file?.name ?? chapter.documents[document].name));
      if (file) {
        for (const line of file.sections.flatMap(section => section.lines)) {
          if (lines.includes(line.id)) entry.append(node("p", "", line.text));
        }
      } else entry.append(node("p", "", "尚未取得。"));
      list.append(entry);
    }
    if (chapter.signing) {
      const item = node("li");
      item.append(node("strong", "", "签署文件目录"),
        signingFileList([chapter.contract, chapter.signing.directory, ...chapter.signing.attachments]));
      list.append(item);
    }
    return list;
  }

  function signingFileList(ids: string[]) {
    const current = new Map(visibleFiles().map(file => [file.id, file]));
    const list = node("ul", "signing-files");
    for (const id of ids) {
      const file = current.get(id);
      list.append(node("li", "", file ? `${file.name}（第 ${file.version} 版）` : `${chapter.documents[id].name}（尚未取得）`));
    }
    return list;
  }
  $("finish").addEventListener("click", showFinishDialog);
  $("restart").addEventListener("click", () => {
    confirm("重新打开这份邀约？", "当前交涉记录和改稿会清空。", [
      ["重新开始", () => {
        if (completedChapters(localStorage).has(chapter.id)) completeChapter(localStorage, chapter.id);
        try { localStorage.removeItem(storageKey); } catch { /* Storage may be unavailable. */ }
        game = openNegotiation(chapter, story);
        view = game.view();
        start(false);
      }, "primary"],
    ]);
  });

  desktopQuery.addEventListener("change", () => {
    renderSheetCue();
    renderComposer();
  });

  function start(replay: boolean) {
    clearInlineContinue();
    clearTimeout(deskCueTimer);
    sheet.classList.remove("desk-cue");
    setPatienceHelp(false);
    delivered = new Set(chapter.initialFiles.map(id => currentFileKey(id, 1)));
    const initialDoc = chapter.initialFiles.includes(chapter.contract)
      ? chapter.contract
      : (chapter.initialFiles[0] ?? chapter.contract);
    unread = new Set(replay ? [] : chapter.initialFiles.filter(id => id !== initialDoc));
    docId = initialDoc;
    docVersion = null;
    showPlan = false;
    selectedSpot = undefined;
    picked = null;
    reused = [];
    batchFiles = [];
    deskCueShown = replay;
    displayPatience = view.maxPatience;
    resultRow = waitRow = latestLineEl = undefined;
    reviewRequested = undefined;
    speakers.clear();
    switchPane("chat");
    timeline.replaceChildren(startOfLog);
    sheet.scrollTop = 0;
    if (replay) {
      const restoredThrough = typeof readThrough === "number" && Number.isInteger(readThrough)
        ? readThrough : view.events.at(-1)?.id ?? 0;
      const pending = view.events.filter(event => event.id > restoredThrough);
      for (const event of view.events) {
        if (event.id > restoredThrough) break;
        renderEvent(event, undefined, true);
      }
      if (delivered.has(currentFileKey(chapter.contract, 1))) docId = chapter.contract;
      playing = pending.length > 0;
      if (!playing) displayPatience = view.patience;
      sync();
      scrollToEnd();
      if (playing) void playback.play(pending);
    } else {
      readThrough = 0;
      playing = true;
      sync();
      void playback.play(view.events);
    }
  }
  start(restored);
}
