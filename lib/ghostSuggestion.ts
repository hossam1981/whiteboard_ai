import {
  Editor,
  TLShape,
  TLShapeId,
  createShapeId,
  toRichText,
} from "tldraw";
import type { Prediction } from "./predict";
import {
  BOX_H,
  BOX_W,
  getArrowEndpoints,
  getNextBoxPosition,
} from "./boxLayout";

export const GHOST_OPACITY = 0.4;
export const MAX_GHOST_OPTIONS = 4;

type GhostMeta = {
  aiGhost?: boolean;
  suggestionGroupId?: string;
  sourceShapeId?: string;
};

export function isGhostShape(shape: TLShape): boolean {
  return !!(shape.meta as GhostMeta)?.aiGhost;
}

export function hasGhostShapes(editor: Editor): boolean {
  return editor.getCurrentPageShapes().some(isGhostShape);
}

export function clearGhostShapes(editor: Editor) {
  const ghosts = editor.getCurrentPageShapes().filter(isGhostShape);
  if (ghosts.length) editor.deleteShapes(ghosts.map((s) => s.id));
}

function createGhostArrow(
  editor: Editor,
  sx: number,
  sy: number,
  ex: number,
  ey: number,
  label: string,
  groupId: string,
  sourceShapeId?: string
) {
  editor.createShape({
    type: "arrow",
    x: sx,
    y: sy,
    opacity: GHOST_OPACITY,
    isLocked: true,
    meta: { aiGhost: true, suggestionGroupId: groupId, sourceShapeId },
    props: {
      start: { x: 0, y: 0 },
      end: { x: ex - sx, y: ey - sy },
      text: label,
      labelPosition: 0.5,
      dash: "dashed",
    },
  });
}

function createGhostBox(
  editor: Editor,
  x: number,
  y: number,
  label: string,
  groupId: string,
  sourceShapeId?: string
) {
  const boxId = createShapeId();
  editor.createShape({
    id: boxId,
    type: "geo",
    x,
    y,
    opacity: GHOST_OPACITY,
    isLocked: true,
    meta: { aiGhost: true, suggestionGroupId: groupId, sourceShapeId },
    props: {
      geo: "rectangle",
      w: BOX_W,
      h: BOX_H,
      richText: toRichText(label),
      dash: "dashed",
    },
  });
  return boxId;
}

export function showGhostSuggestions(
  editor: Editor,
  source: TLShape | undefined,
  prediction: Prediction
) {
  clearGhostShapes(editor);

  const sourceId = source?.id;
  const primaryPos = getNextBoxPosition(source, 0);
  const primaryGroup = `ghost-${createShapeId()}`;
  const { sx, sy, ex, ey } = getArrowEndpoints(
    source,
    primaryPos.x,
    primaryPos.y
  );

  createGhostBox(
    editor,
    primaryPos.x,
    primaryPos.y,
    prediction.next,
    primaryGroup,
    sourceId
  );
  createGhostArrow(
    editor,
    sx,
    sy,
    ex,
    ey,
    prediction.edgeLabel || "",
    primaryGroup,
    sourceId
  );

  const alts = prediction.alternatives?.slice(0, MAX_GHOST_OPTIONS - 1) ?? [];
  alts.forEach((alt, i) => {
    const pos = getNextBoxPosition(source, i + 1);
    const groupId = `ghost-${createShapeId()}`;
    const endpoints = getArrowEndpoints(source, pos.x, pos.y);
    createGhostBox(editor, pos.x, pos.y, alt, groupId, sourceId);
    createGhostArrow(
      editor,
      endpoints.sx,
      endpoints.sy,
      endpoints.ex,
      endpoints.ey,
      "",
      groupId,
      sourceId
    );
  });
}

export function acceptGhost(editor: Editor, boxId: TLShapeId): boolean {
  const box = editor.getShape(boxId);
  if (!box || !isGhostShape(box)) return false;

  const groupId = (box.meta as GhostMeta).suggestionGroupId;
  if (!groupId) return false;

  const otherGhosts = editor
    .getCurrentPageShapes()
    .filter(
      (s) =>
        isGhostShape(s) &&
        (s.meta as GhostMeta).suggestionGroupId !== groupId
    );
  if (otherGhosts.length) editor.deleteShapes(otherGhosts.map((s) => s.id));

  const accepted = editor
    .getCurrentPageShapes()
    .filter((s) => (s.meta as GhostMeta).suggestionGroupId === groupId);

  editor.updateShapes(
    accepted.map((s) => ({
      id: s.id,
      type: s.type,
      opacity: 1,
      isLocked: false,
      meta: {},
      props:
        s.type === "arrow"
          ? { ...(s.props as object), dash: "draw" }
          : { ...(s.props as object), dash: "draw" },
    }))
  );

  editor.select(boxId);
  return true;
}
