import assert from "node:assert/strict";
import test from "node:test";
import {
  applyTranscriptEvent,
  clearStreamingState,
  createTranscript,
  getLastBlockedTurn,
  getTurnBlockedInfo,
  getTurnBlocks,
  getTurnTexts,
  markBlockedTurnRunning,
} from "../src/core/transcript.ts";
import {
  attachmentLabel,
  attachmentView,
  shellCommandOf,
  stripWorkingDirectoryPrefix,
} from "../src/core/format.ts";
import { createTranscriptBatcher } from "../src/core/transcript-batcher.ts";

function event(type, data = {}, options = {}) {
  return {
    seq: options.seq ?? null,
    type,
    ts: options.ts ?? "2026-12-19T12:00:00.000Z",
    turn_id: options.turnId ?? data.turn_id ?? null,
    data,
  };
}

test("format helpers strip working directory context and normalize attachments", () => {
  assert.equal(stripWorkingDirectoryPrefix("[当前工作目录：D:\\work\\app]\n检查"), "检查");
  assert.equal(attachmentLabel({ name: "notes.txt" }), "notes.txt");
  assert.equal(attachmentLabel({ id: "att_1" }), "att_1");
  assert.deepEqual(
    attachmentView({ name: "photo.png", artifact: "D:\\att\\photo.png" }),
    {
      name: "photo.png",
      artifact: "D:\\att\\photo.png",
      kind: "image",
      extension: "png",
      preview: null,
    },
  );
  assert.equal(
    attachmentView({ name: "inline.png", preview: "data:image/png;base64,AAA" })?.preview,
    "data:image/png;base64,AAA",
  );
  assert.equal(attachmentView({ name: "main.ts" })?.kind, "code");
  assert.equal(attachmentView({ name: "data.csv" })?.kind, "sheet");
  assert.equal(attachmentView({ name: "bundle.zip" })?.kind, "archive");
  assert.equal(attachmentView({ name: "方案.docx" })?.kind, "doc");
  assert.equal(attachmentView({ name: "汇报.pptx" })?.kind, "slide");
  assert.equal(attachmentView({ name: "脚本.py" })?.extension, "py");
  assert.equal(attachmentView({ name: "demo.mp4" })?.kind, "video");
  assert.equal(attachmentView({ name: "voice.mp3" })?.kind, "audio");
  assert.equal(attachmentView({ name: "noext" })?.extension, null);
});

test("shellCommandOf extracts the command from shell tool args", () => {
  assert.equal(shellCommandOf({ command: "dir /a" }), "dir /a");
  assert.equal(shellCommandOf({ cmd: "npm test" }), "npm test");
  assert.equal(shellCommandOf({ script: "echo hi" }), "echo hi");
  assert.equal(shellCommandOf("ls -la"), "ls -la");
  assert.equal(shellCommandOf({ command: "   " }), null);
  assert.equal(shellCommandOf({ other: 1 }), null);
  assert.equal(shellCommandOf(null), null);
});

test("transcript projection groups tools, streaming text, and terminal states", () => {
  const transcript = createTranscript();
  const events = [
    event("message.accepted", { message_id: "m1", text: "[当前工作目录：D:\\work]\n检查", attachments: [] }, { seq: 1 }),
    event("turn.started", { trigger_message_id: "m1" }, { seq: 2, turnId: "t1" }),
    event("model.committed", { step: 0, text: "" }, { seq: 3, turnId: "t1" }),
    event("tool.call", { step: 0, call_id: "c1", name: "shell", args: { command: "dir /a" } }, { seq: 4, turnId: "t1" }),
    event("tool.result", { step: 0, call_id: "c1", ok: true, code: "ok", preview: "empty" }, { seq: 5, turnId: "t1" }),
    event("model.committed", { step: 1, text: "当前目录是空的" }, { seq: 6, turnId: "t1" }),
    event("turn.ended", { status: "completed", reason: "complete", text: "当前目录是空的" }, { seq: 7, turnId: "t1" }),
  ];
  for (const item of events) applyTranscriptEvent(transcript, item);

  assert.equal(transcript.entries.length, 2);
  const [user, turn] = transcript.entries;
  assert.equal(user.kind, "user");
  assert.equal(user.text, "检查");
  assert.equal(turn.kind, "turn");
  assert.equal(turn.status, "completed");
  assert.equal(turn.tools.length, 1);
  assert.equal(turn.tools[0].name, "shell");
  assert.equal(turn.tools[0].state, "ok");
  assert.deepEqual(getTurnTexts(turn), { texts: ["当前目录是空的"], streaming: false });
  assert.deepEqual(getTurnBlocks(turn).map((block) => block.kind), ["tools", "text"]);
});

test("transcript projection handles streaming, blocks, and retry", () => {
  const transcript = createTranscript();
  applyTranscriptEvent(transcript, event("message.accepted", { message_id: "m2", text: "BLOCK_ONCE" }));
  applyTranscriptEvent(transcript, event("turn.started", { trigger_message_id: "m2" }, { turnId: "t2" }));
  applyTranscriptEvent(transcript, event("model.delta", { turn_id: "t2", step: 1, attempt: 1, text: "你" }));
  applyTranscriptEvent(transcript, event("model.delta", { turn_id: "t2", step: 1, attempt: 1, text: "好" }));
  const turn = transcript.entries[1];
  assert.deepEqual(getTurnTexts(turn), { texts: ["你好"], streaming: true });
  applyTranscriptEvent(
    transcript,
    event("turn.blocked", { turn_id: "t2", code: "rate_limited", message: "稍后重试", retryable: true }),
  );
  assert.equal(turn.status, "blocked");
  assert.deepEqual(getTurnBlockedInfo(transcript), {
    code: "rate_limited",
    message: "稍后重试",
    retryable: true,
  });
  assert.equal(markBlockedTurnRunning(transcript), turn);
  assert.equal(turn.status, "running");
  assert.equal(getLastBlockedTurn(transcript), null);
  clearStreamingState(transcript);
  applyTranscriptEvent(transcript, event("turn.ended", { status: "canceled", reason: "canceled", text: "" }, { turnId: "t2" }));
  assert.equal(turn.status, "canceled");
  assert.equal(turn.end?.status, "canceled");
});

test("transcript projection keeps reasoning separate from answer text", () => {
  const transcript = createTranscript();
  applyTranscriptEvent(transcript, event("message.accepted", { message_id: "m3", text: "hi" }));
  applyTranscriptEvent(transcript, event("turn.started", { trigger_message_id: "m3" }, { turnId: "t3" }));
  applyTranscriptEvent(transcript, event("model.delta", { turn_id: "t3", step: 0, attempt: 1, reasoning: "先" }));
  applyTranscriptEvent(transcript, event("model.delta", { turn_id: "t3", step: 0, attempt: 1, reasoning: "想一想" }));
  const turn = transcript.entries[1];
  assert.equal(turn.streamingReasoning?.text, "先想一想");
  assert.deepEqual(getTurnBlocks(turn).map((block) => block.kind), ["thinking"]);
  assert.equal(getTurnBlocks(turn)[0].streaming, true);

  applyTranscriptEvent(transcript, event("model.delta", { turn_id: "t3", step: 0, attempt: 1, text: "答案" }));
  assert.equal(turn.streaming?.text, "答案");
  assert.deepEqual(getTurnBlocks(turn).map((block) => block.kind), ["thinking", "text"]);

  applyTranscriptEvent(transcript, event("model.committed", { step: 0, text: "答案" }, { turnId: "t3" }));
  assert.equal(turn.reasonings["0"], "先想一想");
  assert.equal(turn.streamingReasoning, null);
  assert.equal(turn.streaming, null);
  const blocks = getTurnBlocks(turn);
  assert.deepEqual(blocks.map((block) => block.kind), ["thinking", "text"]);
  assert.equal(blocks[0].streaming, false);
});

test("transcript projection appends tool output deltas and keeps final result", () => {
  const transcript = createTranscript();
  applyTranscriptEvent(transcript, event("message.accepted", { message_id: "m4", text: "run" }));
  applyTranscriptEvent(transcript, event("turn.started", { trigger_message_id: "m4" }, { turnId: "t4" }));
  applyTranscriptEvent(transcript, event("tool.call", { step: 0, call_id: "c4", name: "shell", args: { command: "npm test" } }, { turnId: "t4" }));
  applyTranscriptEvent(
    transcript,
    event("tool.output.delta", { turn_id: "t4", step: 0, call_id: "c4", stream: "stdout", text: "line1\n" }, { turnId: "t4" }),
  );
  applyTranscriptEvent(
    transcript,
    event("tool.output.delta", { turn_id: "t4", step: 0, call_id: "c4", stream: "stderr", text: "warn\n" }, { turnId: "t4" }),
  );
  const turn = transcript.entries[1];
  assert.equal(turn.tools[0].output, "line1\nwarn\n");
  assert.equal(turn.tools[0].state, "running");

  applyTranscriptEvent(transcript, event("tool.result", { step: 0, call_id: "c4", ok: true, code: "ok", preview: "done" }, { turnId: "t4" }));
  assert.equal(turn.tools[0].state, "ok");
  assert.equal(turn.tools[0].preview, "done");
  assert.equal(turn.tools[0].output, "line1\nwarn\n");

  applyTranscriptEvent(
    transcript,
    event("tool.output.delta", { turn_id: "t4", step: 0, call_id: "c4", stream: "stdout", text: "late\n" }, { turnId: "t4" }),
  );
  assert.equal(turn.tools[0].output, "line1\nwarn\n");
});

test("transcript batcher coalesces high-frequency events into one flush", () => {
  const transcript = createTranscript();
  let flushes = 0;
  const batcher = createTranscriptBatcher(transcript, () => {
    flushes += 1;
  });
  batcher.push(event("message.accepted", { message_id: "m5", text: "hi" }));
  batcher.push(event("turn.started", { trigger_message_id: "m5" }, { turnId: "t5" }));
  batcher.push(
    event("model.delta", { turn_id: "t5", step: 0, attempt: 1, text: "hello" }, { turnId: "t5" }),
  );
  batcher.push(
    event("model.delta", { turn_id: "t5", step: 0, attempt: 1, text: " world" }, { turnId: "t5" }),
  );
  assert.equal(flushes, 0);
  batcher.flush();
  assert.equal(flushes, 1);

  const turn = transcript.entries[1];
  assert.equal(turn.streaming.text, "hello world");
  assert.equal(typeof turn.revision, "number");

  const blocks = getTurnBlocks(turn);
  assert.equal(getTurnBlocks(turn), blocks);
  batcher.dispose();
});
