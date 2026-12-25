import { isolateHistory } from "@codemirror/commands";
import type { EditorView } from "@codemirror/view";

const headingPattern = /^#{1,6}\s/u;

function countLeading(text: string, char: string): number {
  let count = 0;
  while (count < text.length && text[count] === char) {
    count += 1;
  }
  return count;
}

function countTrailing(text: string, char: string): number {
  let count = 0;
  while (count < text.length && text.at(-(1 + count)) === char) {
    count += 1;
  }
  return count;
}

function toggleStarEmphasis(view: EditorView, markerLength: 1 | 2) {
  const { from, to } = view.state.selection.main;
  const selected = view.state.sliceDoc(from, to);
  const marker = "*".repeat(markerLength);

  const lead = countLeading(selected, "*");
  const trail = countTrailing(selected, "*");
  const hasInner = lead + trail < selected.length;

  const matchesStyle = (left: number, right: number) =>
    markerLength === 1
      ? left % 2 === 1 && right % 2 === 1
      : left >= 2 && right >= 2;

  if (hasInner && matchesStyle(lead, trail)) {
    const unwrapped = selected.slice(
      markerLength,
      selected.length - markerLength
    );
    view.dispatch({
      changes: { from, insert: unwrapped, to },
      selection: { anchor: from, head: from + unwrapped.length },
    });
    view.focus();
    return;
  }

  const beforeText = view.state.sliceDoc(Math.max(0, from - 3), from);
  const afterText = view.state.sliceDoc(
    to,
    Math.min(view.state.doc.length, to + 3)
  );
  const beforeStars = countTrailing(beforeText, "*");
  const afterStars = countLeading(afterText, "*");

  if (
    beforeStars >= markerLength &&
    afterStars >= markerLength &&
    (selected.length === 0 || hasInner) &&
    matchesStyle(beforeStars + lead, afterStars + trail)
  ) {
    view.dispatch({
      changes: [
        { from: from - markerLength, insert: "", to: from },
        { from: to, insert: "", to: to + markerLength },
      ],
      selection: { anchor: from - markerLength, head: to - markerLength },
    });
    view.focus();
    return;
  }

  view.dispatch({
    changes: { from, insert: `${marker}${selected}${marker}`, to },
    selection: { anchor: from + markerLength, head: to + markerLength },
  });
  view.focus();
}

function wrapSelection(view: EditorView, before: string, after: string) {
  const { from, to } = view.state.selection.main;
  const selected = view.state.sliceDoc(from, to);

  if (
    selected.length >= before.length + after.length &&
    selected.startsWith(before) &&
    selected.endsWith(after)
  ) {
    const unwrapped = selected.slice(
      before.length,
      selected.length - after.length
    );
    view.dispatch({
      changes: { from, insert: unwrapped, to },
      selection: { anchor: from, head: from + unwrapped.length },
    });
  } else if (
    from >= before.length &&
    to + after.length <= view.state.doc.length &&
    view.state.sliceDoc(from - before.length, from) === before &&
    view.state.sliceDoc(to, to + after.length) === after
  ) {
    view.dispatch({
      changes: [
        { from: from - before.length, insert: "", to: from },
        { from: to, insert: "", to: to + after.length },
      ],
      selection: { anchor: from - before.length, head: to - before.length },
    });
  } else {
    view.dispatch({
      changes: { from, insert: `${before}${selected}${after}`, to },
      selection: { anchor: from + before.length, head: to + before.length },
    });
  }
  view.focus();
}

function insertAtLineStart(view: EditorView, prefix: string) {
  const { from, to } = view.state.selection.main;
  const { doc } = view.state;
  const startLine = doc.lineAt(from);
  const rawEndLine = doc.lineAt(to);
  const endLineNumber =
    to > from && to === rawEndLine.from && rawEndLine.number > startLine.number
      ? rawEndLine.number - 1
      : rawEndLine.number;

  const lines: ReturnType<typeof doc.line>[] = [];
  for (
    let lineNumber = startLine.number;
    lineNumber <= endLineNumber;
    lineNumber += 1
  ) {
    lines.push(doc.line(lineNumber));
  }

  const nonEmptyLines = lines.filter((line) => line.text.trim().length > 0);
  const targetLines = nonEmptyLines.length > 0 ? nonEmptyLines : lines;
  const allHavePrefix = targetLines.every((line) =>
    line.text.startsWith(prefix)
  );

  const changes = allHavePrefix
    ? targetLines.map((line) => ({
        from: line.from,
        insert: "",
        to: line.from + prefix.length,
      }))
    : targetLines
        .filter((line) => !line.text.startsWith(prefix))
        .map((line) => ({ from: line.from, insert: prefix }));

  if (changes.length > 0) {
    view.dispatch({ changes });
  }
  view.focus();
}

export function toggleBold(view: EditorView) {
  toggleStarEmphasis(view, 2);
}

export function toggleItalic(view: EditorView) {
  toggleStarEmphasis(view, 1);
}

export function toggleInlineCode(view: EditorView) {
  wrapSelection(view, "`", "`");
}

export function insertHeading(view: EditorView, level: number) {
  const prefix = `${"#".repeat(level)} `;
  const { from } = view.state.selection.main;
  const line = view.state.doc.lineAt(from);
  const headingMatch = line.text.match(headingPattern);

  if (headingMatch) {
    view.dispatch({
      changes: {
        from: line.from,
        insert: prefix,
        to: line.from + headingMatch[0].length,
      },
    });
  } else {
    view.dispatch({
      changes: { from: line.from, insert: prefix },
    });
  }
  view.focus();
}

export function toggleList(view: EditorView) {
  insertAtLineStart(view, "- ");
}

export function toggleBlockquote(view: EditorView) {
  insertAtLineStart(view, "> ");
}

export function insertHorizontalRule(view: EditorView) {
  const { from } = view.state.selection.main;
  const line = view.state.doc.lineAt(from);
  const insertText = line.text.length > 0 ? "\n\n---\n\n" : "---\n\n";

  view.dispatch({
    changes: { from: line.to, insert: insertText },
  });
  view.focus();
}

export function insertContentImage(
  view: EditorView,
  source: string | string[],
  range: { from: number; to: number } = view.state.selection.main
) {
  const { from, to } = range;
  const sources = Array.isArray(source) ? source : [source];
  const insert = `\n\n${sources.map((url) => `![内容图片](${url})`).join("\n\n")}\n\n`;
  view.dispatch({
    annotations: isolateHistory.of("full"),
    changes: { from, insert, to },
    selection: { anchor: from + insert.length },
    userEvent: "input.image",
  });
  view.focus();
}
