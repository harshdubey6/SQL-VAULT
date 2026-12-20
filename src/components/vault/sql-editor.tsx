"use client";

import { MSSQL, sql } from "@codemirror/lang-sql";
import { EditorView } from "@codemirror/view";
import { tags as t } from "@lezer/highlight";
import { createTheme } from "@uiw/codemirror-themes";
import CodeMirror, { type Statistics } from "@uiw/react-codemirror";

/** Dark warm code theme, like a printed code block: coral keywords, soft green strings, grey italic comments. */
const codeTheme = createTheme({
  theme: "dark",
  settings: {
    background: "#2b2a26",
    foreground: "#ece9e1",
    caret: "#f19e81",
    selection: "#4b4943",
    selectionMatch: "#403e39",
    lineHighlight: "#33322e",
    gutterBackground: "#2b2a26",
    gutterForeground: "#6e6c66",
    gutterActiveForeground: "#d9d5cb",
    gutterBorder: "transparent",
  },
  styles: [
    { tag: t.keyword, color: "#f19e81", fontWeight: "600" },
    { tag: [t.string, t.special(t.string)], color: "#b9d99f" },
    { tag: [t.number, t.bool, t.null], color: "#e9c27c" },
    { tag: [t.lineComment, t.blockComment, t.comment], color: "#8c8a83", fontStyle: "italic" },
    { tag: [t.typeName, t.standard(t.name)], color: "#8ec5e8" },
    { tag: t.function(t.variableName), color: "#8ec5e8" },
    { tag: [t.operator, t.compareOperator], color: "#f6c4af" },
    { tag: [t.punctuation, t.separator, t.paren, t.squareBracket], color: "#a19d93" },
    { tag: [t.special(t.name), t.quote], color: "#e6dcc8" },
    { tag: t.variableName, color: "#ece9e1" },
  ],
});

const chrome = EditorView.theme(
  {
    ".cm-gutters": { paddingLeft: "10px" },
    ".cm-lineNumbers .cm-gutterElement": { minWidth: "28px", paddingRight: "14px" },
    ".cm-content": { padding: "14px 0" },
    ".cm-line": { padding: "0 18px 0 2px" },
    ".cm-activeLineGutter": { background: "transparent" },
    ".cm-foldGutter .cm-gutterElement": { color: "#6e6c66" },
    ".cm-tooltip": {
      background: "#ffffff",
      color: "#1c1b19",
      border: "1.5px solid #1c1b19",
      borderRadius: "8px",
      boxShadow: "3px 3px 0 0 #1c1b19",
    },
    ".cm-tooltip-autocomplete > ul > li": { fontFamily: "var(--font-mono)" },
    ".cm-tooltip-autocomplete > ul > li[aria-selected]": { background: "#e8673f", color: "#ffffff" },
    ".cm-searchMatch": { background: "#6b4a2a" },
    ".cm-searchMatch-selected": { background: "#a0522d" },
    ".cm-panels": { background: "#353430", color: "#ece9e1", borderColor: "#4b4943" },
    ".cm-panels input, .cm-panels button": { color: "#ece9e1" },
    ".cm-placeholder": { color: "#8c8a83", fontStyle: "italic" },
  },
  { dark: true },
);

const extensions = [sql({ dialect: MSSQL, upperCaseKeywords: true }), EditorView.lineWrapping, chrome];

export function SqlEditor({
  value,
  onChange,
  onStatistics,
  readOnly,
  fontSize = 14,
}: {
  value: string;
  onChange?: (v: string) => void;
  onStatistics?: (s: Statistics) => void;
  readOnly?: boolean;
  fontSize?: number;
}) {
  return (
    <CodeMirror
      style={{ fontSize }}
      value={value}
      onChange={onChange}
      onStatistics={onStatistics}
      theme={codeTheme}
      extensions={extensions}
      readOnly={readOnly}
      editable={!readOnly}
      height="100%"
      className="h-full"
      basicSetup={{
        lineNumbers: true,
        foldGutter: true,
        highlightActiveLine: !readOnly,
        highlightActiveLineGutter: !readOnly,
        autocompletion: !readOnly,
        bracketMatching: true,
        closeBrackets: true,
        indentOnInput: true,
        searchKeymap: true,
        tabSize: 4,
      }}
      placeholder="-- this query is empty,\n-- paste or write your T-SQL here"
    />
  );
}
