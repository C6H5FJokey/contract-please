import assert from "node:assert/strict";
import { test } from "node:test";
import { Story } from "inkjs";
import { openNegotiation } from "../src/negotiation.js";
import { createPlayback } from "../src/playback.js";
import { findChapter } from "../src/chapters.js";
import { chapterUnlocked, completeChapter, completedChapters, saveKey } from "../src/progress.js";
import type { GameEvent, Reference, Save } from "../src/model.js";

const { chapter: boshi, story } = findChapter("boshi-pay")!;
const secondChapter = findChapter("yuchuan")!;
const start = () => openNegotiation(boshi, story);
type Game = ReturnType<typeof start>;
function eventText(event: GameEvent | undefined) {
  assert.ok(event && "text" in event);
  return event.text;
}
const openTopic = (game: Game, id: string) => {
  const events = game.act({ type: "openTopic", from: "clause", id });
  assert.ok(events, `Topic should be available: ${id}`);
  return events;
};
const choose = (game: Game, ...ids: string[]) => {
  for (const id of ids) assert.ok(game.act({ type: "choose", id }), `Choice should be available: ${id}`);
};
const ref = (document: string, line: string, version = 1): Reference => ({ document, line, version });
const fixedPair = [ref("interview", "fixed"), ref("payroll", "fixed")];
const weekendLine = (version = 1) => [ref("payroll", "extra", version)];
const wrongFixed = [ref("contract", "quote"), ref("payroll", "fixed")];
const present = (game: Game, refs: Reference[]) => {
  const events = refs.flatMap(ref => {
    const delta = game.act({ type: "cite", ref });
    assert.ok(delta, "The quote should be selectable at this step");
    return delta;
  });
  const submission = events.find(event => event.kind === "submission");
  assert.ok(submission);
  return submission;
};
const latest = (game: Game, id: string) => game.view().documents.filter(doc => doc.id === id).at(-1);
const lines = (game: Game, id: string) => latest(game, id)!.sections.flatMap(section => section.lines).map(line => line.text);

const startSecond = () => openNegotiation(secondChapter.chapter, secondChapter.story);
function citeCurrent(game: Game, ...keys: string[]) {
  let events: GameEvent[] = [];
  for (const key of keys) {
    const [id, line] = key.split(".");
    const file = latest(game, id);
    assert.ok(file, `Expected file ${id}`);
    const delta = game.act({ type: "cite", ref: ref(id, line, file.version) });
    assert.ok(delta, `Expected to cite ${key}`);
    events = delta;
  }
  if (game.view().proof?.canSubmit) events = game.act({ type: "submitProof" })!;
  const submission = events.find(event => event.kind === "submission");
  assert.ok(submission);
  assert.equal(submission.accepted, true);
  return submission;
}

test("an ending unlocks the next chapter and replaying the first invitation keeps it unlocked", () => {
  const values = new Map<string, string>();
  const storage: Storage = {
    get length() { return values.size; },
    clear: () => values.clear(),
    getItem: key => values.get(key) ?? null,
    key: index => [...values.keys()][index] ?? null,
    removeItem: key => { values.delete(key); },
    setItem: (key, value) => { values.set(key, value); },
  };
  const first = start();
  const id = secondChapter.chapter.id;
  assert.equal(chapterUnlocked(id, completedChapters(storage)), false);
  assert.ok(first.act({ type: "finish", result: "leave" }));
  const key = saveKey(boshi.id);
  storage.setItem(key, JSON.stringify({ ...first.save(), readThrough: 0 }));
  assert.equal(chapterUnlocked(id, completedChapters(storage)), false);
  storage.setItem(key, JSON.stringify({ ...first.save(), readThrough: first.view().events.at(-1)?.id }));
  assert.equal(chapterUnlocked(id, completedChapters(storage)), true);
  completeChapter(storage, boshi.id);
  storage.removeItem(key);
  assert.equal(chapterUnlocked(id, completedChapters(storage)), true);
});

test("Yuchuan opens any clause and can deliver the entire signing directory on request", () => {
  for (let i = 1; i <= 8; i++) {
    const game = startSecond();
    assert.ok(openTopic(game, `0${i}`).some(event => event.kind === "message" && event.who === "player"));
  }
  const game = startSecond();
  const opening = game.view().events;
  const lastAttachment = opening.findIndex(event => event.kind === "file" && event.document === "D02");
  assert.ok(lastAttachment > 0);
  assert.equal(opening[lastAttachment + 1]?.kind, "thought");
  openTopic(game, "08");
  const events = game.act({ type: "choose", id: "pack" })!;
  const attachments = events.filter(event => event.kind === "file");
  assert.deepEqual(attachments.map(event => event.document), secondChapter.chapter.signing?.attachments);
  assert.ok(attachments.at(-1)!.id < events.find(event => event.kind === "thought")!.id);
  assert.ok(game.view().review.choosing);
  openTopic(game, "03");
  choose(game, "access");
  assert.ok(latest(game, "D10"));
  assert.ok(game.view().events.some(event => event.kind === "message" && event.speaker === "meng"));
});

test("Yuchuan retains valid short submissions, drafts, and approved changes across the chapter", () => {
  let game = startSecond();
  openTopic(game, "01");
  choose(game, "pay", "promise");
  assert.ok(game.act({ type: "defer" }));
  assert.equal(game.view().patience, 5);
  choose(game, "file", "promise");
  citeCurrent(game, "D05.03");
  choose(game, "direct", "later");
  openTopic(game, "02");
  choose(game, "probation");
  assert.ok(game.act({ type: "cite", ref: ref("D00", "02") }));
  assert.ok(game.act({ type: "defer" }));
  game = openNegotiation(secondChapter.chapter, secondChapter.story, game.save());
  choose(game, "probation");
  assert.equal(game.view().proof?.confirmed[0]?.line, "02");
  citeCurrent(game, "D01.01", "D01.05");
  choose(game, "employment", "accept");
  assert.equal(latest(game, "D00")?.name, "劳动合同");
  assert.match(lines(game, "D02")[0], /《劳动合同》/);
  assert.ok(latest(game, "D04"));
  openTopic(game, "01");
  choose(game, "accept");
  assert.match(lines(game, "D00")[0], /甲方：与川数字有限公司/);
  assert.equal(latest(game, "D00")?.name, "劳动合同");
  openTopic(game, "05");
  choose(game, "file", "promise");
  citeCurrent(game, "D07.02");
  choose(game, "accept");
  openTopic(game, "06");
  choose(game, "access", "promise");
  assert.ok(game.act({ type: "defer" }));
  choose(game, "file", "promise");
  const p6 = citeCurrent(game, "D10.01", "D08.02");
  assert.equal(p6.speaker, "zheng");
  choose(game, "remove", "accept");
  assert.equal(game.view().amendments.length, 4);
  assert.equal(game.view().events.filter(event => event.kind === "message" && /拉进来/.test(event.text)).length, 1);
});

test("Yuchuan pay amendments can be accepted in either order and preserve both intermediate texts", () => {
  function negotiate(exitFirst: boolean) {
    const game = startSecond();
    if (exitFirst) {
      openTopic(game, "04");
      choose(game, "exit", "promise");
      citeCurrent(game, "D09.03", "D09.02");
      choose(game, "email", "accept");
      openTopic(game, "04");
      choose(game, "days", "file", "promise");
      citeCurrent(game, "D04.02");
      choose(game, "accept");
    } else {
      openTopic(game, "04");
      choose(game, "file", "promise");
      citeCurrent(game, "D04.02");
      choose(game, "accept");
      openTopic(game, "04");
      choose(game, "exit", "promise");
      citeCurrent(game, "D09.02", "D09.03");
      choose(game, "email", "accept");
    }
    const versions = game.view().documents.filter(doc => doc.id === "D00");
    assert.equal(versions.length, 3);
    assert.equal(game.view().amendments.length, 2);
    return game;
  }
  const exitFirst = negotiate(true);
  const daysFirst = negotiate(false);
  for (const id of ["D00", "D04", "D09"]) assert.deepEqual(lines(exitFirst, id), lines(daysFirst, id));
  assert.match(lines(exitFirst, "D00").join(" "), /不以在岗满七日.*个人邮箱申请结算/);
  const events = exitFirst.act({ type: "finish", result: "sign" })!;
  assert.equal(exitFirst.view().outcome, "sign");
  assert.ok(events.some(event => event.kind === "file" && event.document === "D08"));
  assert.ok(events.some(event => event.kind === "thought" && event.text.includes("谈下来的几处")));
  assert.equal(events.at(-1)?.kind, "thought");
});

test("Yuchuan can defer the exit proof before receiving the handover guide", () => {
  const game = startSecond();
  openTopic(game, "04");
  choose(game, "file", "promise");
  citeCurrent(game, "D04.02");
  choose(game, "accept");

  openTopic(game, "04");
  choose(game, "records", "email", "promise");
  assert.equal(latest(game, "D09"), undefined);
  assert.ok(game.act({ type: "defer" }));
  assert.equal(game.view().patience, 5);
  choose(game, "file");
  assert.ok(latest(game, "D09"));
  choose(game, "promise");
  citeCurrent(game, "D09.02", "D09.03");
  choose(game, "email", "accept");

  openTopic(game, "08");
  choose(game, "exit", "settlement");
  assert.match(eventText(game.view().events.at(-1)), /账号照关.*个人邮箱申请/);
});

test("Yuchuan proof accepts a sufficient reference with supporting material", () => {
  const game = startSecond();
  openTopic(game, "05");
  choose(game, "file", "promise");
  const submission = citeCurrent(game, "D07.03", "D07.02");
  assert.equal(submission.quotes.length, 2);
  assert.match(eventText(game.view().events.find(event => event.id === submission.id + 1)), /你刚说报到以后不会少.*前三个月不交.*以后也不补/);
  assert.equal(game.view().patience, 5);
});

test("Yuchuan can inspect the signing pack without silently receiving missing attachments", () => {
  const game = startSecond();
  openTopic(game, "08");
  choose(game, "versions");
  const events = game.act({ type: "choose", id: "pack" })!;
  assert.ok(events.some(event => event.kind === "review" && event.mode === "files"));
  assert.ok(!events.some(event => event.kind === "file"));
  assert.equal(latest(game, "D09"), undefined);
  assert.equal(game.view().phase, "active");
});

test("an exposed contradiction can be noticed before the material is available", () => {
  const game = start();
  assert.equal(game.act({ type: "cite", ref: fixedPair[0] }), null);
  openTopic(game, "salary");
  choose(game, "confirm");
  assert.ok(game.view().proof);
  assert.equal(latest(game, "payroll"), undefined);
  assert.equal(game.act({ type: "cite", ref: fixedPair[1] }), null);
  assert.ok(game.act({ type: "defer" }));
  assert.equal(game.view().patience, 5);
  assert.equal(game.view().proof, null);
  choose(game, "lines", "confirm");
  assert.ok(present(game, fixedPair.slice().reverse()).accepted);
});

test("each confirmation reveals the next thought without grading, and the first quote can be revised after reload", () => {
  let game = start();
  openTopic(game, "salary");
  choose(game, "lines", "confirm");
  const first = game.act({ type: "cite", ref: wrongFixed[0] });
  assert.ok(first);
  assert.equal(first.length, 1);
  assert.equal(first[0].kind, "thought");
  assert.match(first[0].text, /^（这一处记下了.*固定工资.*）$/);
  assert.equal(game.view().stats.submissions, 0);
  assert.equal(game.view().patience, 5);
  game = openNegotiation(boshi, story, game.save());
  assert.equal(game.view().review.activeTopic, "salary");
  assert.equal(game.view().proof?.confirmed[0].line, "quote");
  assert.equal(game.act({ type: "cite", ref: wrongFixed[0] }), null);
  assert.ok(game.act({ type: "revise", index: 0 }));
  assert.equal(game.view().proof?.confirmed.length, 0);
  const correct = present(game, fixedPair.slice().reverse());
  assert.ok(correct.accepted);
  const response = game.view().events.find(event => event.id === correct.id + 1);
  assert.ok(response?.kind === "message");
  assert.equal(response.who, "player");
  assert.match(response.text, /固定八千.*标准工时.*六千八/);
});

test("deferring after confirming one line is free and preserves the confirmed draft in Boshi", () => {
  const game = start();
  openTopic(game, "salary");
  choose(game, "lines", "confirm");
  assert.ok(game.act({ type: "cite", ref: fixedPair[1] }));
  const reply = game.act({ type: "defer" });
  assert.ok(reply);
  assert.ok(reply.some(event => event.kind === "thought" && /先把她刚才这句话记下来/.test(event.text)));
  assert.equal(game.view().patience, 5);
  assert.equal(game.view().stats.submissions, 0);
  assert.equal(game.view().review.activeTopic, "salary");
  choose(game, "confirm");
  assert.equal(game.view().proof?.confirmed.length, 1);
  assert.equal(game.view().proof?.confirmed[0].line, "fixed");
  assert.ok(game.view().proof?.claim);
});

test("the monthly total is not a fixed wage; the failed submission is saved with its exact quotes", () => {
  let game = start();
  openTopic(game, "salary");
  choose(game, "lines", "confirm");
  const submission = present(game, wrongFixed);
  assert.equal(submission.accepted, false);
  const feedback = game.view().events.filter(event => event.id > submission.id);
  assert.match(eventText(feedback.find(event => event.kind === "message" && event.who === "contact")), /总包.*没在正文里写八千全是底薪/);
  assert.match(eventText(feedback.find(event => event.kind === "thought")), /总包标准.*另一份记录/);
  assert.equal(game.view().patience, 4);
  const previous = game.view();
  game = openNegotiation(boshi, story, JSON.parse(JSON.stringify(game.save())));
  assert.deepEqual(game.view(), previous);
  choose(game, "confirm");
  assert.deepEqual(present(game, submission.quotes).quotes, submission.quotes);
  assert.equal(game.view().patience, 3);
  choose(game, "confirm");
  const sameTotal = present(game, [ref("contract", "quote"), ref("interview", "fixed")]);
  assert.equal(sameTotal.accepted, false);
  const sameFeedback = game.view().events.filter(event => event.id > sameTotal.id);
  assert.match(eventText(sameFeedback.find(event => event.kind === "thought")), /六千八/);
});

test("only a written amendment recovers one point and it updates both files", () => {
  const game = start();
  openTopic(game, "salary");
  choose(game, "lines", "insist", "insist", "confirm");
  assert.ok(present(game, fixedPair).accepted);
  assert.equal(game.view().patience, 4);
  assert.equal(latest(game, "contract")!.version, 1);
  assert.equal(game.view().review.choosing, false);
  assert.equal(game.act({ type: "openTopic", from: "clause", id: "hours" }), null);
  choose(game, "counter");
  assert.equal(game.view().patience, 4);
  choose(game, "accept");
  assert.equal(game.view().patience, 5);
  assert.equal(game.view().stats.deadlocks, 1);
  assert.match(lines(game, "contract").join(" "), /固定工资为 7,400 元/);
  assert.match(lines(game, "payroll").join(" "), /固定工资为 7,400 元/);
  assert.equal(game.view().documents.filter(doc => doc.id === "contract").length, 2);
  assert.equal(game.view().review.choosing, true);
  assert.equal(game.view().review.activeTopic, undefined);
  assert.equal(game.view().review.topics.find(item => item.id === "salary")?.amended, true);
  assert.equal(game.view().choices.length, 0);
  assert.match(eventText(openTopic(game, "salary")[0]), /改过的报酬/);
  assert.equal(game.view().review.choosing, true);
  assert.deepEqual(game.view().amendments, ["fixed"]);
  openTopic(game, "hours");
});

test("a single quote can directly rebut the latest statement; a roster is not a settlement rule", () => {
  const game = start();
  openTopic(game, "copy");
  choose(game, "files");
  openTopic(game, "hours");
  choose(game, "roster", "lines", "roster", "one");
  assert.ok(latest(game, "roster"));
  assert.equal(game.view().proof?.count, 1);
  assert.equal(present(game, [ref("roster", "saturday")]).accepted, false);
  const feedback = game.view().events.slice(-3);
  assert.match(eventText(feedback.find(event => event.kind === "message" && event.who === "contact")), /拟排班.*只写你哪天要到场/);
  assert.match(eventText(feedback.find(event => event.kind === "thought")), /薪酬确认单/);
  choose(game, "one");
  const correct = present(game, weekendLine());
  assert.ok(correct.accepted);
  assert.ok(correct.claim);
  assert.match(correct.claim, /去一场就给一场的钱/);
  assert.equal(correct.quotes.length, 1);
  const response = game.view().events.find(event => event.id === correct.id + 1);
  assert.ok(response?.kind === "message");
  assert.equal(response.who, "player");
  assert.match(response.text, /须完成当月两次周六布撤展轮值.*第二场临时取消.*一分钱拿不到/);
  choose(game, "check", "accept");
  assert.equal(game.view().patience, 5);
  assert.equal(game.view().stats.submissions, 2);
  assert.match(lines(game, "contract").join(" "), /不设最低轮值次数/);
  assert.match(latest(game, "contract")!.sections.find(section => section.id === "hours")!.lines[1].text, /实际工时.*另行结算/);
  assert.match(lines(game, "roster").join(" "), /须到场/);
});

test("the campus card triggers zero-penalty character Easter eggs across Chapter 1 and Chapter 2 without losing progress", () => {
  // Chapter 1: fixedWindow (preserves already-confirmed quote 1!) and weekendWindow (repeat line)
  let game = start();
  assert.equal(latest(game, "campusCard")?.name, "校园一卡通");
  openTopic(game, "salary");
  choose(game, "lines", "confirm");
  assert.ok(game.act({ type: "cite", ref: ref("interview", "fixed") }));
  assert.equal(game.view().proof?.confirmed.length, 1);
  const fixedCard = game.act({ type: "cite", ref: ref("campusCard", "card") })!;
  assert.ok(fixedCard.some(event => event.kind === "submission" && event.harmless === true && event.accepted === false));
  assert.match(eventText(fixedCard.find(event => event.kind === "message" && event.who === "contact")), /学校饭卡/);
  assert.equal(game.view().patience, 5);
  assert.equal(game.view().stats.wrong, 0);
  assert.equal(game.view().proof?.confirmed.length, 1);
  assert.equal(game.view().proof?.confirmed[0].line, "fixed");

  // Save/reload preserves harmless Easter egg state cleanly
  game = openNegotiation(boshi, story, game.save());
  assert.equal(game.view().patience, 5);
  assert.equal(game.view().proof?.confirmed.length, 1);
  assert.ok(game.act({ type: "cite", ref: ref("payroll", "fixed") })?.some(event => event.kind === "submission" && event.accepted));
  choose(game, "accept");

  // Second time in weekendWindow uses Lin Yue's repeat reaction and still costs 0 patience
  openTopic(game, "hours");
  choose(game, "one");
  const repeatCard = game.act({ type: "cite", ref: ref("campusCard", "card") })!;
  assert.ok(repeatCard.some(event => event.kind === "submission" && event.harmless === true));
  assert.match(eventText(repeatCard.find(event => event.kind === "message" && event.who === "contact")), /刚才看过啦/);
  assert.equal(game.view().patience, 5);
  assert.equal(game.view().stats.wrong, 0);
  assert.ok(game.view().proof);

  // Chapter 2: Xu Ran (P1), Meng Qiao (P2 when joined), and Zheng Heng (P6) all respond harmlessly
  const yuchuan = startSecond();
  openTopic(yuchuan, "01");
  choose(yuchuan, "management");
  yuchuan.act({ type: "endTopic" });

  openTopic(yuchuan, "01");
  choose(yuchuan, "pay", "promise");
  const xuCard = yuchuan.act({ type: "cite", ref: ref("campusCard", "card") })!;
  assert.match(eventText(xuCard.find(event => event.kind === "message" && event.who === "contact")), /毕业证之前已经核过了/);
  assert.equal(yuchuan.view().patience, 5);
  assert.ok(yuchuan.act({ type: "defer" }));
  yuchuan.act({ type: "endTopic" });

  openTopic(yuchuan, "02");
  choose(yuchuan, "probation");
  const mengCard = yuchuan.act({ type: "cite", ref: ref("campusCard", "card") })!;
  assert.match(eventText(mengCard.find(event => event.kind === "message" && event.speaker === "meng")), /别拿它刷我们门禁/);
  assert.equal(yuchuan.view().patience, 5);
  assert.ok(yuchuan.act({ type: "defer" }));
  yuchuan.act({ type: "endTopic" });

  openTopic(yuchuan, "06");
  choose(yuchuan, "file", "access", "promise");
  const zhengCard = yuchuan.act({ type: "cite", ref: ref("campusCard", "card") })!;
  assert.match(eventText(zhengCard.find(event => event.kind === "message" && event.speaker === "zheng")), /不怀疑你上过学/);
  assert.equal(yuchuan.view().patience, 5);
  assert.equal(yuchuan.view().stats.wrong, 0);
});

test("an old quote changed by an amendment remains in the archive but cannot prove the new version", () => {
  const game = start();
  openTopic(game, "salary");
  choose(game, "lines", "confirm");
  present(game, fixedPair);
  choose(game, "accept");
  openTopic(game, "hours");
  choose(game, "one");
  const stale = present(game, weekendLine());
  assert.equal(stale.accepted, false);
  assert.match(stale.quotes[0].text, /计入招聘所列的 8,000/);
  assert.match(eventText(game.view().events.at(-3)), /改之前的旧稿/);
  assert.match(eventText(game.view().events.at(-2)), /最新版里的原文/);
  choose(game, "one");
  assert.ok(present(game, weekendLine(2)).accepted);
  choose(game, "accept");
  assert.equal(game.view().patience, 5);
});

test("changing the order of the negotiations produces the same final contract and confirmation sheet", () => {
  const fixedFirst = start();
  openTopic(fixedFirst, "salary");
  choose(fixedFirst, "lines", "confirm");
  present(fixedFirst, fixedPair);
  choose(fixedFirst, "accept");
  openTopic(fixedFirst, "hours");
  choose(fixedFirst, "one");
  present(fixedFirst, weekendLine(2));
  choose(fixedFirst, "accept");

  const weekendFirst = start();
  openTopic(weekendFirst, "copy");
  choose(weekendFirst, "files");
  openTopic(weekendFirst, "hours");
  choose(weekendFirst, "one");
  present(weekendFirst, weekendLine());
  choose(weekendFirst, "accept");
  openTopic(weekendFirst, "salary");
  choose(weekendFirst, "confirm");
  assert.ok(present(weekendFirst, fixedPair).accepted, "Unchanged lines from an earlier version are still usable");
  choose(weekendFirst, "accept");
  for (const id of ["contract", "payroll"]) assert.deepEqual(lines(fixedFirst, id), lines(weekendFirst, id));
  assert.equal(weekendFirst.view().patience, 5);
  assert.deepEqual(weekendFirst.view().choices, []);
});

test("reopening an amended topic can produce a second revision without replaying the original dispute", () => {
  const game = start();
  openTopic(game, "copy");
  choose(game, "files");
  openTopic(game, "hours");
  choose(game, "one");
  for (let attempt = 0; attempt < 2; attempt++) {
    assert.equal(present(game, [ref("interview", "extra")]).accepted, false);
    choose(game, "one");
  }
  assert.ok(present(game, weekendLine()).accepted);
  choose(game, "accept");
  assert.equal(game.view().patience, 4);
  openTopic(game, "hours");
  assert.deepEqual(game.view().choices.map(choice => choice.id), ["request", "later"]);
  choose(game, "request", "accept");
  assert.equal(game.view().patience, 5);
  assert.deepEqual(game.view().amendments, ["weekend", "timeRecords"]);
  const records = game.view().documents.filter(doc => doc.id === "contract").map(doc =>
    doc.sections.find(section => section.id === "hours")!.lines.find(line => line.id === "record")!.text);
  assert.equal(new Set(records).size, 3);
  assert.match(records[2], /提供本人明细/);
  openTopic(game, "hours");
  assert.equal(game.view().review.choosing, true);
  assert.deepEqual(game.view().amendments, ["weekend", "timeRecords"]);
});

test("skipping the typewriter reveals only the current line and leaves the next line waiting", async () => {
  const log: (string | number)[] = [];
  let resume: (() => void) | undefined;
  let startTyping!: () => void;
  const typing = new Promise<void>(resolve => { startTyping = resolve; });
  const playback = createPlayback({
    show(event, text) {
      log.push(event.id);
      if (text !== "") return;
      startTyping();
      return update => { if (update === "合同发你了。") log.push(update); };
    },
    waiting: () => {},
    waitForNextLine: event => new Promise(resolve => { resume = resolve; log.push(`pause ${event.id}`); }),
    reviewFiles: async () => {},
    onIdle: () => log.push("idle"),
    reduced: () => false,
  });
  const pending = playback.play([
    { id: 1, kind: "message", who: "contact", text: "合同发你了。" },
    { id: 2, kind: "thought", text: "（我先看看。）" },
    { id: 3, kind: "message", who: "player", text: "我有个问题。" },
  ]);
  await typing;
  assert.deepEqual(log, [1]);
  playback.skip(); // Finish the typewriter, without acknowledging the line.
  await Promise.resolve();
  assert.deepEqual(log, [1, "合同发你了。", "pause 1"]);
  playback.skip();
  assert.ok(resume);
  resume();
  await Promise.resolve();
  assert.deepEqual(log, [1, "合同发你了。", "pause 1", 2, "pause 2"]);
  resume();
  await pending;
  assert.deepEqual(log, [1, "合同发你了。", "pause 1", 2, "pause 2", 3, "idle"]);
});

test("attachment playback waits after a batch even with reduced motion or a skip request", async () => {
  const log: (string | number)[] = [];
  let resume: (() => void) | undefined;
  const playback = createPlayback({
    show: event => { log.push(event.id); return undefined; },
    waiting: () => {},
    waitForNextLine: async () => { assert.fail("The final line should give control back to the player"); },
    reviewFiles: event => new Promise(resolve => { resume = resolve; log.push(`review ${event.id}`); }),
    onIdle: () => log.push("idle"),
    reduced: () => true,
  });
  const pending = playback.play([{ id: 1, kind: "file", document: "contract", version: 2, name: "合同", revised: true }, { id: 2, kind: "file", document: "attachment", version: 2, name: "附件", revised: true }, { id: 3, kind: "thought", text: "看完了。" }]);
  playback.skip();
  assert.deepEqual(log, [1, 2, "review 2"]);
  assert.ok(resume);
  resume();
  await pending;
  assert.deepEqual(log, [1, 2, "review 2", 3, "idle"]);
});

test("at zero, only leave or a full-patience continuation is available; continuing retains the dossier and transcript", () => {
  let game = start();
  openTopic(game, "salary");
  choose(game, "lines", "confirm");
  present(game, fixedPair);
  choose(game, "accept");
  openTopic(game, "hours");
  for (let index = 0; index < 5; index++) {
    choose(game, "one");
    present(game, weekendLine());
  }
  assert.equal(game.view().phase, "refused");
  assert.equal(game.view().patience, 0);
  assert.match(eventText(game.view().events.at(-2)), /电子签流程暂停一下/);
  assert.equal(game.act({ type: "choose", id: "one" }), null);
  assert.equal(game.act({ type: "openTopic", from: "clause", id: "term" }), null);
  assert.equal(game.act({ type: "finish", result: "sign" }), null);
  const saved = game.save();
  const refused = game.view();
  game = openNegotiation(boshi, story, saved);
  assert.deepEqual(game.view(), refused);
  assert.ok(game.act({ type: "continue" }));
  const resumed = game.view();
  assert.equal(resumed.patience, 5);
  assert.equal(resumed.stats.continues, 1);
  assert.equal(resumed.review.activeTopic, "hours");
  assert.deepEqual(resumed.documents, refused.documents);
  assert.deepEqual(resumed.amendments, ["fixed"]);
  assert.deepEqual(resumed.events.slice(0, refused.events.length), refused.events);
  for (let index = 0; index < 5; index++) choose(game, "roster", "cancel", "insist");
  assert.equal(game.view().patience, 0);
  assert.ok(game.act({ type: "continue" }));
  assert.equal(game.view().stats.continues, 2);
  assert.ok(game.act({ type: "finish", result: "sign" }));
  assert.equal(game.view().outcome, "sign");
  assert.equal(game.view().stats.continues, 2);
});

test("only the player can start any of the six clause topics", () => {
  const game = start();
  const ids = ["term", "role", "hours", "salary", "insurance", "copy"];
  assert.deepEqual(game.view().review.topics.map(topic => topic.id), ids);
  assert.equal(game.view().review.choosing, true);
  assert.equal(game.act({ type: "choose", id: "confirm" }), null);
  assert.equal(game.act({ type: "openTopic", from: "clause", id: "unknown" }), null);
  for (const id of ids) {
    const opened = openTopic(game, id);
    assert.ok(opened[0].kind === "message" && opened[1].kind === "message");
    assert.equal(opened[0].who, "player");
    assert.equal(opened[1].who, "contact");
    assert.equal(game.view().review.activeTopic, id);
    assert.equal(game.act({ type: "openTopic", from: "clause", id: "term" }), null);
    assert.ok(game.act({ type: "endTopic" }));
    assert.equal(game.view().review.choosing, true);
  }
  assert.equal(game.view().patience, 5);
});

test("ordinary clauses and voluntary pauses return to review without restoring patience", () => {
  const game = start();
  openTopic(game, "salary");
  choose(game, "lines", "insist", "insist");
  assert.equal(game.view().patience, 4);
  assert.ok(game.act({ type: "endTopic" }));
  for (const [id, followUp] of [["term", "dates"], ["role", "locations"], ["insurance", "records"], ["copy", "files"]]) {
    openTopic(game, id);
    choose(game, followUp);
    assert.equal(game.view().review.choosing, true);
    assert.equal(game.view().patience, 4);
  }
  assert.deepEqual(game.view().amendments, []);
  assert.ok(latest(game, "payroll"));
});

test("the player may sign the original or abandon after a refusal", () => {
  const direct = start();
  assert.ok(direct.act({ type: "finish", result: "sign" }));
  assert.equal(direct.view().outcome, "sign");
  assert.deepEqual(direct.view().amendments, []);
  assert.ok(latest(direct, "payroll"));

  const refused = start();
  openTopic(refused, "salary");
  choose(refused, "lines");
  for (let index = 0; index < 5; index++) choose(refused, "insist", "insist");
  assert.ok(refused.act({ type: "finish", result: "leave" }));
  assert.equal(refused.view().outcome, "leave");
  assert.equal(refused.act({ type: "continue" }), null);
});

test("a floor plan discovery opens a reply and supplies evidence without forcing a conversation", () => {
  const { chapter, story } = findChapter("window-demo")!;
  let game = openNegotiation(chapter, story);
  const hotspot = { type: "openTopic", from: "hotspot", id: "window" } as const;
  assert.equal(game.act(hotspot), null);
  openTopic(game, "delivery");
  assert.deepEqual(game.view().choices.map(choice => choice.id), ["later"]);
  choose(game, "later");
  assert.ok(game.act({ type: "investigate", id: "window" })?.some(event => event.kind === "discovery"));
  assert.equal(game.view().review.activeTopic, undefined);
  assert.equal(game.act({ type: "investigate", id: "window" }), null);
  game = openNegotiation(chapter, story, game.save());
  assert.ok(game.act(hotspot));
  choose(game, "show");
  assert.ok(present(game, [ref("observation", "stain")]).accepted);
  choose(game, "accept");
  assert.deepEqual(game.view().amendments, ["repair"]);
  assert.match(lines(game, "contract").join(" "), /共同验收/);
  assert.deepEqual(openNegotiation(chapter, story, game.save()).view(), game.view());
});

test("the standalone Ink preview can enter any of Boshi's six topics without game state", () => {
  for (const label of ["合同期限", "岗位与地点", "工作时间", "劳动报酬", "社会保险", "文本与附件"]) {
    const preview = new Story(story);
    preview.allowExternalFunctionFallbacks = true;
    while (preview.canContinue) preview.Continue();
    const choice = preview.currentChoices.find(item => item.text.includes(label));
    assert.ok(choice);
    preview.ChooseChoiceIndex(choice.index);
    assert.match(preview.Continue() ?? "", /我/);
    while (preview.canContinue) preview.Continue();
    assert.ok(preview.currentChoices.length);
  }
});

test("Boshi retains proved offers across pauses and keeps the 7400 counteroffer after a final deadlock", () => {
  const game = start();
  openTopic(game, "salary");
  choose(game, "lines", "confirm");
  assert.ok(present(game, fixedPair).accepted);
  choose(game, "later");
  assert.equal(game.view().review.choosing, true);

  const resumed = openTopic(game, "salary");
  assert.match(eventText(resumed[1]), /七千四/);
  choose(game, "counter", "insist");
  assert.equal(game.view().patience, 4);
  assert.equal(game.view().stats.deadlocks, 1);
  assert.ok(game.view().choices.some(choice => choice.id === "accept"));
  choose(game, "accept");
  assert.deepEqual(game.view().amendments, ["fixed"]);
  assert.equal(game.view().patience, 5);

  openTopic(game, "hours");
  choose(game, "one");
  assert.ok(present(game, weekendLine(2)).accepted);
  choose(game, "later");
  const resumedHours = openTopic(game, "hours");
  assert.match(eventText(resumedHours[1]), /把「做满两次」的门槛删掉/);
  choose(game, "accept");
  assert.deepEqual(game.view().amendments, ["fixed", "weekend"]);
  const ended = game.act({ type: "finish", result: "sign" })!;
  assert.ok(ended.some(event => event.kind === "thought" && /核心的钱算守住了/.test(event.text)));
});

test("Boshi hours topic does not spoil or open weekend proof before the payroll sheet is obtained elsewhere", () => {
  const game = start();
  openTopic(game, "hours");
  choose(game, "roster");
  assert.ok(latest(game, "roster"));
  assert.equal(latest(game, "payroll"), undefined);

  const beforePayroll = game.act({ type: "choose", id: "one" })!;
  assert.equal(game.view().proof, null);
  assert.equal(game.view().review.choosing, true);
  assert.doesNotMatch(eventText(beforePayroll.find(event => event.kind === "message" && event.who === "contact")), /确认单写两场/);
  assert.match(eventText(beforePayroll.find(event => event.kind === "thought")), /确认单/);

  openTopic(game, "hours");
  choose(game, "lines");
  assert.equal(latest(game, "payroll"), undefined);
  assert.equal(game.view().review.choosing, true);

  openTopic(game, "salary");
  choose(game, "lines");
  assert.ok(latest(game, "payroll"));
  game.act({ type: "endTopic" });

  openTopic(game, "hours");
  choose(game, "one");
  assert.ok(game.view().proof);
  assert.ok(present(game, weekendLine()).accepted);
});

test("Yuchuan accepts D08.02 + D10.02 in P6 and keeps mistake feedback aligned with speaker perspective and state", () => {
  const p6Game = startSecond();
  openTopic(p6Game, "06");
  choose(p6Game, "file", "access", "promise");
  const p6 = citeCurrent(p6Game, "D08.02", "D10.02");
  assert.equal(p6.accepted, true);
  assert.match(eventText(p6Game.view().events.find(event => event.id === p6.id + 1)), /岗位资料权限确认.*不配置这些权限/);
  choose(p6Game, "remove", "later");
  const resumedP6 = openTopic(p6Game, "06");
  assert.equal(resumedP6.filter(event => event.kind === "message" && event.who === "contact").length, 1);
  choose(p6Game, "accept");

  const feedbackGame = startSecond();
  openTopic(feedbackGame, "01");
  choose(feedbackGame, "pay", "promise");
  const p1Wrong = feedbackGame.act({ type: "cite", ref: ref("D00", "01") })!;
  assert.match(eventText(p1Wrong.find(event => event.kind === "message" && event.who === "contact")), /分工归分工/);
  assert.doesNotMatch(eventText(p1Wrong.find(event => event.kind === "message" && event.who === "contact")), /可我问的是/);
  assert.ok(feedbackGame.act({ type: "endTopic" }));

  openTopic(feedbackGame, "05");
  choose(feedbackGame, "file", "promise");
  feedbackGame.act({ type: "cite", ref: ref("D07", "01") });
  const p5Wrong = feedbackGame.act({ type: "submitProof" })!;
  assert.match(eventText(p5Wrong.find(event => event.kind === "message" && event.who === "contact")), /还说明不了/);
  assert.doesNotMatch(eventText(p5Wrong.find(event => event.kind === "message" && event.who === "contact")), /不代表社保也交了/);
  feedbackGame.act({ type: "endTopic" });

  openTopic(feedbackGame, "02");
  choose(feedbackGame, "form", "work", "probation");
  feedbackGame.act({ type: "cite", ref: ref("D03", "01") });
  feedbackGame.act({ type: "cite", ref: ref("D06", "02") });
  feedbackGame.act({ type: "cite", ref: ref("D03", "02") });
  const p2Contract = feedbackGame.act({ type: "submitProof" })!;
  assert.match(eventText(p2Contract.find(event => event.kind === "message" && event.who === "contact")), /合同里写三个月实践/);
  feedbackGame.act({ type: "endTopic" });

  openTopic(feedbackGame, "04");
  choose(feedbackGame, "file", "promise");
  citeCurrent(feedbackGame, "D04.02");
  choose(feedbackGame, "accept");
  openTopic(feedbackGame, "04");
  choose(feedbackGame, "exit", "promise");
  feedbackGame.act({ type: "cite", ref: ref("D04", "02", 2) });
  const p4AfterA3 = feedbackGame.act({ type: "cite", ref: ref("D09", "01") })!;
  assert.doesNotMatch(eventText(p4AfterA3.find(event => event.kind === "message" && event.who === "contact")), /七天那件事可以另谈/);
});

test("Yuchuan follow-up branches do not replay opening speeches or reference missing files", () => {
  const game = startSecond();
  openTopic(game, "01");
  choose(game, "management");
  const t1Personal = game.act({ type: "choose", id: "personal" })!;
  assert.equal(t1Personal.filter(event => event.kind === "message" && event.who === "contact").length, 1);
  assert.ok(game.view().choices.some(choice => choice.id === "file"));
  game.act({ type: "endTopic" });

  openTopic(game, "03");
  choose(game, "schedule");
  const t3Loop = game.act({ type: "choose", id: "attendance" })!;
  assert.equal(t3Loop.filter(event => event.kind === "message" && event.who === "player").length, 1);
  assert.equal(t3Loop.filter(event => event.kind === "message" && event.who === "contact").length, 1);
  game.act({ type: "endTopic" });

  openTopic(game, "07");
  choose(game, "equipment");
  const t7Loop = game.act({ type: "choose", id: "keep" })!;
  assert.equal(t7Loop.filter(event => event.kind === "message" && event.who === "player").length, 1);
  assert.equal(t7Loop.filter(event => event.kind === "message" && event.who === "contact").length, 1);
  game.act({ type: "endTopic" });

  openTopic(game, "04");
  choose(game, "days", "work");
  const t4Loop = game.act({ type: "choose", id: "records" })!;
  assert.equal(t4Loop.filter(event => event.kind === "message" && event.who === "contact").length, 1);
  assert.doesNotMatch(eventText(t4Loop.find(event => event.kind === "message" && event.who === "contact")), /还没来就想着走/);
});
