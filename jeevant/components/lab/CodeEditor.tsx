"use client";

import { useMemo, useRef, type KeyboardEvent } from "react";
import { highlight } from "@/lib/lab/highlight";
import type { LabLanguage } from "@/lib/lab/share";

type Props = {
  value: string;
  language: LabLanguage;
  onChange: (value: string) => void;
  onRun: () => void;
};

// insertText keeps the browser's own undo history, which setting the value would erase.
function insert(area: HTMLTextAreaElement, text: string) {
  if (!document.execCommand(text ? "insertText" : "delete", false, text)) {
    area.setRangeText(text, area.selectionStart, area.selectionEnd, "end");
    area.dispatchEvent(new Event("input", { bubbles: true }));
  }
}

export default function CodeEditor({ value, language, onChange, onRun }: Props) {
  const tokens = useMemo(() => highlight(value, language), [value, language]);
  const lines = value.split("\n").length;
  const leaving = useRef(false);
  const unit = language === "python" ? "    " : "  ";

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    const area = event.currentTarget;
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      onRun();
      return;
    }
    // Escape, then Tab, moves on to the next control for keyboard users.
    if (event.key === "Escape") {
      leaving.current = true;
      return;
    }
    const start = area.selectionStart;
    const lineStart = value.lastIndexOf("\n", start - 1) + 1;

    if (event.key === "Tab" && !leaving.current) {
      event.preventDefault();
      const end = area.selectionEnd;
      if (!event.shiftKey && start === end) {
        insert(area, unit);
        return;
      }
      const block = value.slice(lineStart, end);
      const next = event.shiftKey
        ? block.replace(new RegExp(`^ {1,${unit.length}}`, "gm"), "")
        : block.replace(/^(?=.)/gm, unit);
      if (next === block) return;
      area.setSelectionRange(lineStart, end);
      insert(area, next);
      if (start !== end) area.setSelectionRange(lineStart, lineStart + next.length);
      else area.setSelectionRange(Math.max(lineStart, end - block.length + next.length), Math.max(lineStart, end - block.length + next.length));
      return;
    }
    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault();
      const before = value.slice(lineStart, start);
      const indent = before.match(/^\s*/)?.[0] ?? "";
      const opens = language === "python" ? /:\s*$/ : /[{([]\s*$/;
      insert(area, `\n${indent}${opens.test(before) ? unit : ""}`);
      return;
    }
    if (event.key !== "Shift") leaving.current = false;
  }

  return (
    <div className="lab-editor">
      <div className="lab-gutter" aria-hidden="true">
        {Array.from({ length: lines }, (_, index) => (
          <span key={index}>{index + 1}</span>
        ))}
      </div>
      <div className="lab-code">
        <pre aria-hidden="true">
          {tokens.map((token, index) =>
            token.kind === "plain" ? token.text : <span key={index} className={`tok-${token.kind}`}>{token.text}</span>
          )}
          {"\n"}
        </pre>
        <textarea
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => { leaving.current = false; }}
          aria-label="Code editor. Press Escape, then Tab, to leave."
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          wrap="off"
        />
      </div>
    </div>
  );
}
