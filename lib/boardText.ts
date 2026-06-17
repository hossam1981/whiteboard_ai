import type { Editor, TLShape } from "tldraw";

function isGhost(shape: TLShape): boolean {
  return !!(shape.meta as { aiGhost?: boolean })?.aiGhost;
}

// Pull readable text out of a shape, tolerant of tldraw versions.
export function readShapeText(shape: TLShape): string {
  const props: any = (shape as any).props || {};
  if (typeof props.text === "string") return props.text.trim();
  if (props.richText) {
    const out: string[] = [];
    const walk = (node: any) => {
      if (!node) return;
      if (typeof node.text === "string") out.push(node.text);
      if (Array.isArray(node.content)) node.content.forEach(walk);
    };
    walk(props.richText);
    return out.join(" ").trim();
  }
  return "";
}

export function isLabeledBox(shape: TLShape): boolean {
  if (shape.type === "arrow" || shape.type === "draw" || shape.type === "line") {
    return false;
  }
  if (isGhost(shape)) return false;
  return !!readShapeText(shape);
}

// Turn the current page into a compact list the model can reason about.
export function getBoardText(editor: Editor): string {
  const shapes = editor.getCurrentPageShapes();
  const lines: string[] = [];
  for (const s of shapes) {
    if (s.type === "arrow" || s.type === "draw" || s.type === "line") continue;
    if (isGhost(s)) continue;
    const t = readShapeText(s);
    lines.push(`- ${t || `(unlabeled ${s.type})`} @(${Math.round(s.x)},${Math.round(s.y)})`);
  }
  return lines.join("\n");
}

export function countLabeledBoxes(editor: Editor): number {
  return editor.getCurrentPageShapes().filter(isLabeledBox).length;
}

// The selected labeled box is the autocomplete "cursor".
export function getSelectedLabeledBox(editor: Editor): TLShape | undefined {
  const sel = editor
    .getSelectedShapes()
    .filter((s) => s.type !== "arrow" && !isGhost(s));
  for (let i = sel.length - 1; i >= 0; i--) {
    if (isLabeledBox(sel[i])) return sel[i];
  }
  return undefined;
}

export function getLastLabeledBox(editor: Editor): TLShape | undefined {
  const boxes = editor.getCurrentPageShapes().filter(isLabeledBox);
  return boxes[boxes.length - 1];
}

// Pick the shape we should predict after: selection first, else last labeled box.
export function getSourceShape(editor: Editor): TLShape | undefined {
  return getSelectedLabeledBox(editor) ?? getLastLabeledBox(editor);
}

export function getPredictPrompt(editor: Editor, source: TLShape): string {
  const label = readShapeText(source) || "(unlabeled)";
  const board = getBoardText(editor);
  return `ACTIVE box — predict what should come AFTER this one:
"${label}" @(${Math.round(source.x)},${Math.round(source.y)})

All boxes on the board:
${board}`;
}
