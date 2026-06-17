import { Editor, TLShape, createShapeId, toRichText } from "tldraw";
import {
  BOX_H,
  BOX_W,
  getArrowEndpoints,
  getNextBoxPosition,
} from "./boxLayout";

// Create a new labelled box to the right of `source` and draw an arrow to it.
export function createConnectedBox(editor: Editor, source: TLShape | undefined, label: string) {
  const { x, y } = getNextBoxPosition(source, 0);

  const boxId = createShapeId();
  editor.createShape({
    id: boxId,
    type: "geo",
    x,
    y,
    props: {
      geo: "rectangle",
      w: BOX_W,
      h: BOX_H,
      // toRichText keeps us compatible with current tldraw text format
      richText: toRichText(label),
    },
  });

  // Best-effort connector. Arrow binding APIs shift between tldraw versions,
  // so we wrap it: if it fails, the box still appears and the user can
  // connect by hand. This is the one piece worth hardening for your version.
  try {
    const { sx, sy, ex, ey } = getArrowEndpoints(source, x, y);
    editor.createShape({
      type: "arrow",
      x: sx,
      y: sy,
      props: {
        start: { x: 0, y: 0 },
        end: { x: ex - sx, y: ey - sy },
      },
    });
  } catch (err) {
    console.warn("Arrow auto-connect skipped (adjust for your tldraw version):", err);
  }

  editor.select(boxId);
  return boxId;
}
