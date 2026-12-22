import assert from "node:assert/strict";
import test from "node:test";
import xterm from "@xterm/headless";
import { ChatTerminal } from "../src/terminal.js";

function terminal(cols = 32, rows = 8, color = true) {
  const term = new xterm.Terminal({ cols, rows, allowProposedApi: true });
  const draft = { line: "", cursor: 0 };
  let pending = "";
  const chat = new ChatTerminal(
    {
      get columns() {
        return term.cols;
      },
      get rows() {
        return term.rows;
      },
      write(chunk: string | Uint8Array) {
        pending += chunk;
        return true;
      },
    },
    draft,
    true,
    color,
  );
  const type = (line: string, cursor = line.length) => {
    Object.assign(draft, { line, cursor });
    chat.redraw();
  };
  const send = () => {
    const text = draft.line;
    Object.assign(draft, { line: "", cursor: 0 });
    chat.user(text);
  };
  const read = async () => {
    await new Promise<void>((resolve) => term.write(pending, resolve));
    pending = "";
    const buffer = term.buffer.active;
    const lines = Array.from({ length: buffer.length }, (_, i) => buffer.getLine(i)!.translateToString(true));
    return { buffer, lines, text: lines.join("\n"), cursor: buffer.baseY + buffer.cursorY };
  };
  return { term, chat, type, send, read };
}

test("typing beyond the margin leaves one grey draft, then one grey scrollback entry", async () => {
  const { chat, type, send, read } = terminal(24, 6);
  chat.output("Previous response");
  const message = "Can you help me make a new scenario with two interacting systems?";
  for (let i = 1; i <= message.length; i++) type(message.slice(0, i));
  const draft = await read();
  assert.equal(draft.text.match(/Can you/g)?.length, 1);
  const start = draft.lines.findIndex((line) => line.includes("Can you"));
  assert.equal(
    draft.lines
      .slice(start, draft.cursor + 1)
      .map((line) => line.slice(3))
      .join(""),
    message,
  );
  assert.equal(draft.buffer.getLine(start)!.getCell(23)!.getBgColor(), 253);
  send();
  chat.spinner("Thinking");
  chat.spinner("");
  chat.output("✓ file_read");
  chat.stream("Here is ");
  chat.stream("the answer.\n");
  chat.endStream();
  const result = await read();
  assert.equal(result.lines[0], "Previous response");
  assert.equal(result.text.match(/Can you/g)?.length, 1);
  assert.equal(result.buffer.getLine(start)!.getCell(3)!.getBgColor(), 253);
  assert.equal(result.buffer.getLine(start)!.getCell(3)!.getFgColor(), 235);
  assert.ok(start < result.buffer.baseY);
  assert.match(result.text, /✓ file_read\nHere is the answer\./);
  assert.doesNotMatch(result.text, /Thinking/);
  assert.equal(result.lines[result.cursor].trimEnd(), " ›");
});

test("editing across rows during streaming keeps the cursor and removes stale lines", async () => {
  const { chat, type, read } = terminal(16);
  chat.user("prior turn");
  chat.stream("123456789012345");
  type("abcdefghijklmnopqrstuvwxy", 3);
  const middle = await read();
  assert.equal(middle.buffer.cursorX, 6);
  assert.equal(middle.lines[middle.cursor], " › abcdefghijkl");
  chat.stream("678\nLast");
  type("abc");
  chat.stream(" line");
  chat.endStream();
  chat.spinner("Working...");
  chat.spinner("");
  const result = await read();
  assert.match(result.text, /1234567890123456\n78\nLast line\n\n › abc/);
  assert.doesNotMatch(result.text, /def|mno|Working/);
  assert.equal(result.text.match(/prior turn/g)?.length, 1);
  assert.equal(result.buffer.cursorX, 6);
});

test("wide and combined characters use display cells and survive resize", async () => {
  const { term, chat, type, read } = terminal(17, 9);
  chat.output("keep");
  type("a界e\u0301🎮0123456789", 6);
  const first = await read();
  assert.equal(first.buffer.cursorX, 9);
  term.resize(36, 9);
  chat.redraw();
  const wider = await read();
  assert.equal(wider.lines[wider.cursor], " › a界e\u0301🎮0123456789");
  term.resize(12, 9);
  chat.redraw();
  const narrow = await read();
  assert.equal(narrow.text.match(/a界/g)?.length, 1);
  assert.equal(narrow.lines[0], "keep");
  assert.equal(narrow.buffer.cursorX, 9);
});

test("tall drafts scroll within the composer and commit in full even with color off", async () => {
  const { chat, type, send, read } = terminal(16, 4, false);
  chat.output("keep");
  const message = "abcdef012345".repeat(12);
  for (let i = 0; i <= message.length; i++) type(message.slice(0, i));
  type(message, 2);
  type(message);
  send();
  chat.close();
  const { lines, text, buffer } = await read();
  assert.equal(lines[0], "keep");
  assert.equal(text.match(/abcdef012345/g)?.length, 12);
  assert.equal(buffer.getLine(2)!.getCell(3)!.isBgDefault(), true);
});

test("a queued follow-up never splits a streamed answer or leaves a stale preview", async () => {
  const { chat, read } = terminal();
  chat.user("first");
  chat.stream("Still ");
  chat.queue(["next question"]);
  assert.match((await read()).text, /Queued \(1\) next question/);
  chat.stream("working.");
  chat.endStream();
  chat.queue([]);
  chat.user("next question");
  const { text } = await read();
  assert.match(text, / › first\n\nStill working\.\n\n › next question/);
  assert.equal(text.match(/next question/g)?.length, 1);
  assert.doesNotMatch(text, /Queued/);
});

test("long code copied across soft wraps keeps its original line breaks", async () => {
  const { chat, read, type } = terminal(16, 6);
  const code = "const path = 'https://example.test/data/part-1';";
  for (const ch of code) {
    chat.stream(ch);
    type("my draft wraps across two rows");
  }
  chat.stream("\nnext");
  chat.endStream();
  const { buffer, lines } = await read();
  const copied = lines.map((line, i) => (buffer.getLine(i)!.isWrapped ? "" : "\n") + line).join("");
  assert.ok(copied.includes(code + "\nnext"), copied);
});

test("streamed controls cannot clear scrollback or move the cursor", async () => {
  const { chat, read } = terminal();
  chat.user("first");
  chat.stream("\x1b[2J\x1b[Hsecond");
  chat.close();
  assert.match((await read()).text, / › first\n\nsecond/);
});

test("redirected output has no composer, typed text, or cursor control sequences", () => {
  let output = "";
  const chat = new ChatTerminal(
    {
      columns: 80,
      rows: 24,
      write(chunk: string | Uint8Array) {
        output += chunk;
        return true;
      },
    },
    { line: "draft", cursor: 5 },
    false,
    false,
  );
  chat.user("question");
  chat.spinner("Thinking...");
  chat.stream("answer");
  chat.output("done");
  chat.close();
  assert.equal(output, "answer\ndone\n");
});
