import { stripVTControlCharacters } from "node:util";
import stringWidth from "string-width";

const graphemes = new Intl.Segmenter();
const reset = "\x1b[0m";
const grey = "\x1b[48;5;253;38;5;235m";
const newline = "\r\n";
const up = (n: number) => (n > 0 ? `\x1b[${n}A` : "");

// Terminal controls in pasted text and tool/model output must never move the cursor.
export function displayText(text: string): string {
  return stripVTControlCharacters(text)
    .replace(/\r\n/g, "\n")
    .replace(/\t/g, "    ")
    .replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f]/g, "");
}

interface Row {
  text: string;
  width: number;
}

// Explicit line breaks avoid the terminal's delayed wrap at the right margin.
// Readline offsets count UTF-16 units, whereas the cursor moves in screen cells.
function wrap(text: string, width: number, cursor = text.length) {
  const rows: Row[] = [];
  let row: Row = { text: "", width: 0 };
  let cursorRow = 0;
  let column = 0;
  for (const { segment, index } of graphemes.segment(text)) {
    const cells = segment.length === 1 && segment >= " " && segment <= "~" ? 1 : stringWidth(segment);
    if (segment === "\n" || (row.width && row.width + cells > width)) {
      rows.push(row);
      row = { text: "", width: 0 };
    }
    if (segment !== "\n") {
      row.text += segment;
      row.width += cells;
    }
    if (index < cursor) {
      cursorRow = rows.length;
      column = row.width;
    } else if (index === cursor && segment !== "\n") {
      cursorRow = rows.length;
      column = row.width - cells;
    }
  }
  rows.push(row);
  return { rows, cursorRow, column };
}

type Screen = Pick<NodeJS.WriteStream, "write" | "columns" | "rows">;
type Draft = { readonly line: string; readonly cursor: number };

/** Only the unfinished reply line, status and editor are ever repainted.
 * Everything above them belongs to the terminal's native scrollback. */
export class ChatTerminal {
  private cursorRow = 0;
  private partial = "";
  private status = "";
  private queued = "";
  private closed = false;

  constructor(
    private readonly screen: Screen,
    private readonly draft: Draft,
    private readonly interactive: boolean,
    private readonly color: boolean,
  ) {}

  private get width() {
    return Math.max(2, (this.screen.columns || 80) - 1);
  }

  private message(text: string, cursor = text.length) {
    const prefix = this.width >= 6 ? " › " : "";
    const { rows, cursorRow, column } = wrap(
      displayText(text),
      this.width - prefix.length,
      displayText(text.slice(0, cursor)).length,
    );
    const lines = rows.map((row, i) => {
      const line = (i === 0 ? prefix : " ".repeat(prefix.length)) + row.text;
      return this.color ? grey + line + "\x1b[K" + reset : line;
    });
    return { lines, cursorRow, column: column + prefix.length };
  }

  private erase() {
    return "\x1b[?25l\r" + up(this.cursorRow) + "\x1b[J";
  }

  redraw(committed = "") {
    if (this.closed || !this.interactive) return;
    // Leave room to extend the last physical row of an in-progress answer.
    const height = Math.max(1, (this.screen.rows || 24) - (this.partial ? 1 : 0));
    const live = [];
    if (live.length + 1 < height) {
      live.push(this.status && stringWidth(this.status) <= this.width ? this.status : "");
    }
    if (this.queued && live.length + 1 < height) {
      const { rows } = wrap(this.queued, this.width - 1);
      live.push(rows[0].text + (rows.length > 1 ? "…" : ""));
    }

    const { lines, cursorRow, column } = this.message(this.draft.line, this.draft.cursor);
    // Keep even a screenful of pasted input editable without scrolling its
    // first rows into history. On submit, user() prints the entire message.
    const room = height - live.length;
    const first = Math.max(0, cursorRow - room + 1);
    const visible = lines.slice(first, first + room);
    const previous = this.erase();
    this.cursorRow = live.length + cursorRow - first;
    live.push(...visible);
    const restore = up(live.length - 1 - this.cursorRow) + `\x1b[${column + 1}G`;
    this.screen.write(previous + committed + live.join(newline) + restore + "\x1b[?25h");
  }

  spinner(status: string) {
    this.status = status;
    this.redraw();
  }

  queue(messages: readonly string[]) {
    // Show the next request without inserting it in the middle of a streamed sentence.
    this.queued = messages.length
      ? "  Queued (" + messages.length + ") " + displayText(messages[0].slice(0, 256))
      : "";
    this.redraw();
  }

  stream(chunk: string) {
    const text = displayText(chunk);
    if (!text) return;
    if (!this.interactive) {
      this.screen.write(text);
      this.partial = text.slice(-1) === "\n" ? "" : text.slice(-1);
      return;
    }
    // Let the terminal soft-wrap code and URLs so copying a reply preserves
    // its original line breaks. Replay just the unfinished physical row to
    // handle a token boundary at the last column (delayed autowrap).
    const resume = this.partial ? up(1) : "";
    const combined = this.partial + text;
    const tail = combined.slice(combined.lastIndexOf("\n") + 1);
    this.partial = wrap(tail, this.width + 1).rows.at(-1)!.text;
    this.redraw(resume + combined.replaceAll("\n", newline) + (this.partial ? newline : ""));
  }

  endStream() {
    if (!this.interactive && this.partial) this.screen.write("\n");
    this.partial = "";
  }

  // Callers add trusted color styling only after cleaning external text.
  output(text: string) {
    this.endStream();
    if (this.interactive) this.redraw(text.replace(/\r?\n/g, newline) + newline);
    else this.screen.write(text + "\n");
  }

  user(text: string) {
    if (!this.interactive) return;
    this.endStream();
    this.redraw(newline + this.message(text).lines.join(newline) + newline + newline);
  }

  close() {
    if (this.closed) return;
    this.endStream();
    this.closed = true;
    if (this.interactive) this.screen.write(this.erase() + reset + "\x1b[?25h");
  }
}
