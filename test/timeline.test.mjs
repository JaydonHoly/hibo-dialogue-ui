import assert from "node:assert/strict";
import test from "node:test";
import {
  applyTranscriptEvent,
  createTranscript,
} from "../src/core/transcript.ts";
import {
  createTimelineModel,
  hiboTranscriptToTimeline,
} from "../src/core/timeline.ts";
import { createTimelineStore } from "../src/core/timeline-store.ts";
import { resolveTimelineLabels } from "../src/core/labels.ts";
import { createHiboAdapter } from "../src/adapters/hibo.ts";

function event(type, data = {}, options = {}) {
  return {
    seq: options.seq ?? null,
    type,
    ts: options.ts ?? "2026-12-19T12:00:00.000Z",
    turn_id: options.turnId ?? data.turn_id ?? null,
    data,
  };
}

test("hibo transcript converts to neutral timeline model", () => {
  const transcript = createTranscript();
  applyTranscriptEvent(
    transcript,
    event("message.accepted", {
      message_id: "m1",
      text: "看看这个文件",
      attachments: [{ id: "att_1", name: "notes.txt" }],
    }),
  );
  applyTranscriptEvent(
    transcript,
    event("turn.started", { trigger_message_id: "m1" }, { turnId: "t1" }),
  );
  applyTranscriptEvent(
    transcript,
    event("model.delta", { turn_id: "t1", step: 0, attempt: 1, reasoning: "先思考" }, { turnId: "t1" }),
  );
  applyTranscriptEvent(
    transcript,
    event("tool.call", { step: 0, call_id: "c1", name: "shell", args: { command: "ls" } }, { turnId: "t1" }),
  );
  applyTranscriptEvent(
    transcript,
    event("tool.output.delta", { turn_id: "t1", step: 0, call_id: "c1", stream: "stdout", text: "a.txt\n" }, { turnId: "t1" }),
  );
  applyTranscriptEvent(
    transcript,
    event("tool.result", { step: 0, call_id: "c1", ok: true, preview: "done" }, { turnId: "t1" }),
  );
  applyTranscriptEvent(
    transcript,
    event("model.delta", { turn_id: "t1", step: 1, attempt: 1, text: "结果是 a.txt" }, { turnId: "t1" }),
  );
  applyTranscriptEvent(
    transcript,
    event("turn.ended", { status: "completed", text: "结果是 a.txt", usage: null }, { turnId: "t1" }),
  );

  const model = hiboTranscriptToTimeline(transcript);
  assert.equal(model.entries.length, 2);
  const [user, assistant] = model.entries;
  assert.equal(user.kind, "user");
  assert.equal(user.attachments?.[0]?.name, "notes.txt");
  assert.equal(assistant.kind, "assistant");
  assert.equal(assistant.status, "completed");
  const thinking = assistant.blocks.find((block) => block.kind === "thinking");
  assert.equal(thinking?.text, "先思考");
  const tools = assistant.blocks.find((block) => block.kind === "tools");
  assert.equal(tools?.tools[0]?.name, "shell");
  assert.equal(tools?.tools[0]?.status, "ok");
  assert.equal(tools?.tools[0]?.output, "a.txt\n");
  const text = assistant.blocks.find((block) => block.kind === "text");
  assert.equal(text?.text, "结果是 a.txt");
});

test("hibo adapter updates a timeline store on flush and resets cleanly", () => {
  const store = createTimelineStore([], { batching: false });
  let flushes = 0;
  const adapter = createHiboAdapter({ store, onFlush: () => { flushes += 1; } });
  adapter.push(event("message.accepted", { message_id: "m2", text: "hi" }));
  adapter.push(event("turn.started", { trigger_message_id: "m2" }, { turnId: "t2" }));
  adapter.push(
    event("model.delta", { turn_id: "t2", step: 0, attempt: 1, text: "hello" }, { turnId: "t2" }),
  );
  assert.equal(store.getSnapshot().model.entries.length, 0);
  adapter.flush();
  const entries = store.getSnapshot().model.entries;
  assert.equal(flushes, 1);
  assert.equal(entries.length, 2);
  assert.equal(entries[1].blocks[0].text, "hello");
  adapter.reset();
  assert.equal(store.getSnapshot().model.entries.length, 0);
  adapter.dispose();
});

test("hibo adapter preserves unchanged entry references and restores cached models", () => {
  const store = createTimelineStore([], { batching: false });
  const adapter = createHiboAdapter({ store });
  const firstEvents = [
    event("message.accepted", { message_id: "m1", text: "hi" }),
    event("turn.started", { trigger_message_id: "m1" }, { turnId: "t1" }),
    event("model.delta", { turn_id: "t1", step: 0, attempt: 1, text: "one" }, { turnId: "t1" }),
    event("turn.ended", { turn_id: "t1", status: "completed" }, { turnId: "t1" }),
  ];
  adapter.pushMany(firstEvents);
  adapter.flush();
  const firstEntries = store.getSnapshot().model.entries;
  assert.equal(firstEntries.length, 2);

  const secondEvents = [
    event("message.accepted", { message_id: "m2", text: "again" }),
    event("turn.started", { trigger_message_id: "m2" }, { turnId: "t2" }),
    event("model.delta", { turn_id: "t2", step: 0, attempt: 1, text: "two" }, { turnId: "t2" }),
  ];
  adapter.pushMany(secondEvents);
  adapter.flush();
  const secondEntries = store.getSnapshot().model.entries;
  assert.equal(secondEntries.length, 4);
  assert.equal(secondEntries[0], firstEntries[0]);
  assert.equal(secondEntries[1], firstEntries[1]);
  assert.notEqual(secondEntries[3], firstEntries[1]);

  const allEvents = [...firstEvents, ...secondEvents];
  adapter.restore(allEvents, store.getSnapshot().model);
  const restored = store.getSnapshot().model.entries;
  assert.equal(restored.length, 4);
  assert.equal(restored[0], secondEntries[0]);
  assert.equal(restored[3], secondEntries[3]);

  adapter.push(
    event("model.delta", { turn_id: "t2", step: 0, attempt: 1, text: "!" }, { turnId: "t2" }),
  );
  adapter.flush();
  const afterDelta = store.getSnapshot().model.entries;
  assert.equal(afterDelta[0], restored[0]);
  assert.equal(afterDelta[2], restored[2]);
  assert.notEqual(afterDelta[3], restored[3]);
  adapter.dispose();
});

test("timeline store batches notifications, tracks revisions, and updates entries", () => {
  const store = createTimelineStore([], { batching: false });
  let calls = 0;
  const unsubscribe = store.subscribe(() => {
    calls += 1;
  });
  store.setEntries([
    { kind: "user", id: "u1", text: "hi" },
    { kind: "assistant", id: "a1", status: "running", blocks: [] },
  ]);
  assert.equal(calls, 1);
  store.updateEntry("a1", (entry) => ({ ...entry, status: "completed" }));
  assert.equal(calls, 2);
  const assistant = store.getSnapshot().model.entries[1];
  assert.equal(assistant.status, "completed");
  assert.equal(assistant.revision, 1);
  store.updateEntry("missing", (entry) => entry);
  assert.equal(calls, 2);
  store.removeEntry("u1");
  assert.equal(store.getSnapshot().model.entries.length, 1);
  store.dispose();
  unsubscribe();
  store.setEntries([]);
  assert.equal(calls, 3);
});

test("hibo adapter derives deliverables from file tool events", () => {
  const adapter = createHiboAdapter();
  adapter.pushMany([
    event("message.accepted", { message_id: "m-file", text: "生成一个页面" }),
    event("turn.started", { trigger_message_id: "m-file" }, { turnId: "t-file" }),
    event(
      "tool.call",
      {
        step: 0,
        call_id: "call-write-1",
        name: "write_file",
        args: {
          path: "C:\\work\\workspace\\flowfield.html",
          content: "<!doctype html>",
        },
      },
      { turnId: "t-file" },
    ),
    event(
      "tool.result",
      {
        step: 0,
        call_id: "call-write-1",
        ok: true,
        preview: JSON.stringify({
          bytes: 7130,
          path: "C:\\work\\workspace\\flowfield.html",
        }),
      },
      { turnId: "t-file" },
    ),
    event(
      "tool.call",
      {
        step: 0,
        call_id: "call-write-2",
        name: "write_file",
        args: { path: "_extract.js", content: "console.log(1)" },
      },
      { turnId: "t-file" },
    ),
    event(
      "tool.result",
      {
        step: 0,
        call_id: "call-write-2",
        ok: true,
        preview: JSON.stringify({ bytes: 15, path: "_extract.js" }),
      },
      { turnId: "t-file" },
    ),
    event(
      "tool.call",
      {
        step: 0,
        call_id: "call-shell-del",
        name: "shell",
        args: { command: "del _extract.js && dir /b" },
      },
      { turnId: "t-file" },
    ),
    event(
      "tool.result",
      { step: 0, call_id: "call-shell-del", ok: true, preview: "ok" },
      { turnId: "t-file" },
    ),
    event(
      "tool.call",
      {
        step: 0,
        call_id: "call-edit",
        name: "edit_file",
        args: { path: "C:\\work\\workspace\\flowfield.html" },
      },
      { turnId: "t-file" },
    ),
    event(
      "tool.result",
      { step: 0, call_id: "call-edit", ok: true, preview: "{}" },
      { turnId: "t-file" },
    ),
    event("turn.ended", { status: "completed" }, { turnId: "t-file" }),
  ]);
  adapter.flush();
  const model = adapter.snapshot();
  const assistant = model.entries.find((entry) => entry.kind === "assistant");
  assert.ok(assistant);
  const block = assistant.blocks.find((item) => item.kind === "deliverables");
  assert.ok(block);
  assert.equal(block.items.length, 1);
  assert.equal(block.items[0].name, "flowfield.html");
  assert.equal(block.items[0].path, "C:\\work\\workspace\\flowfield.html");
  assert.equal(block.items[0].change, "created");
  assert.equal(block.items[0].size, 7130);
  assert.equal(block.items[0].mediaType, "text/html");
  adapter.reset();
  assert.equal(adapter.store.getSnapshot().model.entries.length, 0);
  adapter.dispose();
});

test("timeline labels resolve locale and overrides", () => {
  const zh = resolveTimelineLabels("zh-CN");
  assert.equal(zh.processTitle, "执行过程");
  assert.equal(zh.processSummary(2, 3), "2 段思考 · 3 个工具");
  const en = resolveTimelineLabels("en", { processTitle: "Steps" });
  assert.equal(en.processTitle, "Steps");
  assert.equal(en.thinking, "Thinking");
  assert.equal(en.processSummary(1, 1), "1 thinking · 1 tool");
  assert.deepEqual(createTimelineModel(), { entries: [], revision: 0 });
});

test("english timeline labels contain no hardcoded Chinese", () => {
  const en = resolveTimelineLabels("en");
  for (const [key, value] of Object.entries(en)) {
    const samples =
      typeof value === "string"
        ? [value]
        : typeof value === "function"
          ? [value("sample"), value(0), value(2)]
          : [];
    for (const sample of samples) {
      assert.doesNotMatch(String(sample), /[\u4e00-\u9fff]/, `${key} contains Chinese`);
    }
  }
});
