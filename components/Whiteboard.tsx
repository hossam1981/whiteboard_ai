"use client";

import { Tldraw, useEditor, type TLEventInfo, type TLShape } from "tldraw";
import "tldraw/tldraw.css";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  getPredictPrompt,
  getSelectedLabeledBox,
  getSourceShape,
  isLabeledBox,
  readShapeText,
} from "@/lib/boardText";
import { createConnectedBox } from "@/lib/createBox";
import {
  acceptGhost,
  clearGhostShapes,
  hasGhostShapes,
  isGhostShape,
  showGhostSuggestions,
} from "@/lib/ghostSuggestion";
import { predictNext, type Prediction } from "@/lib/predict";
import { saveBoard, loadBoard } from "@/lib/supabase";

const PREDICT_DEBOUNCE_MS = 600;

export default function Whiteboard() {
  return (
    <Tldraw persistenceKey="ai-whiteboard">
      <Panels />
    </Tldraw>
  );
}

function Panels() {
  const editor = useEditor();
  const [loading, setLoading] = useState(false);
  const [suggestion, setSuggestion] = useState<Prediction | null>(null);
  const [hasGhosts, setHasGhosts] = useState(false);
  const [activeSourceLabel, setActiveSourceLabel] = useState<string | null>(null);

  const internalUpdate = useRef(false);
  const predicting = useRef(false);
  const predictTimer = useRef<ReturnType<typeof setTimeout>>();
  const activeSourceId = useRef<string | null>(null);

  const refreshGhostState = useCallback(() => {
    setHasGhosts(hasGhostShapes(editor));
  }, [editor]);

  const dismissGhosts = useCallback(() => {
    internalUpdate.current = true;
    clearGhostShapes(editor);
    internalUpdate.current = false;
    setSuggestion(null);
    refreshGhostState();
  }, [editor, refreshGhostState]);

  const runPredict = useCallback(
    async (source: TLShape) => {
      if (predicting.current) return;

      predicting.current = true;
      setLoading(true);
      setSuggestion(null);
      setActiveSourceLabel(readShapeText(source) || null);

      try {
        const pred = await predictNext(getPredictPrompt(editor, source));
        setSuggestion(pred);
        internalUpdate.current = true;
        showGhostSuggestions(editor, source, pred);
        internalUpdate.current = false;
        activeSourceId.current = source.id;
        refreshGhostState();
      } catch (e) {
        console.error(e);
      } finally {
        predicting.current = false;
        setLoading(false);
      }
    },
    [editor, refreshGhostState]
  );

  const requestAutocomplete = useCallback(
    (source?: TLShape) => {
      clearTimeout(predictTimer.current);
      predictTimer.current = setTimeout(() => {
        if (internalUpdate.current || predicting.current) return;

        const active = source ?? getSelectedLabeledBox(editor) ?? getSourceShape(editor);
        if (!active) {
          dismissGhosts();
          activeSourceId.current = null;
          setActiveSourceLabel(null);
          return;
        }

        if (active.id === activeSourceId.current && hasGhostShapes(editor)) return;

        if (hasGhostShapes(editor)) {
          internalUpdate.current = true;
          clearGhostShapes(editor);
          internalUpdate.current = false;
        }

        void runPredict(active);
      }, PREDICT_DEBOUNCE_MS);
    },
    [editor, dismissGhosts, runPredict]
  );

  useEffect(() => {
    loadBoard(editor);
  }, [editor]);

  // Autocomplete follows selection — click any box to move the "cursor".
  useEffect(() => {
    let prevSelectionKey = editor.getSelectedShapeIds().join(",");

    const unsub = editor.store.listen(
      () => {
        if (internalUpdate.current || predicting.current) return;

        const selectionKey = editor.getSelectedShapeIds().join(",");
        if (selectionKey === prevSelectionKey) return;
        prevSelectionKey = selectionKey;

        const selected = getSelectedLabeledBox(editor);
        if (!selected) {
          if (!selectionKey) {
            dismissGhosts();
            activeSourceId.current = null;
            setActiveSourceLabel(null);
          }
          return;
        }

        requestAutocomplete(selected);
      },
      { scope: "session" }
    );

    return () => {
      unsub();
      clearTimeout(predictTimer.current);
    };
  }, [editor, dismissGhosts, requestAutocomplete]);

  // When a box gets its label (same selection, text just added).
  useEffect(() => {
    const unsub = editor.store.listen(
      (entry) => {
        if (internalUpdate.current || predicting.current) return;

        let labelChanged = false;
        for (const [from, to] of Object.values(entry.changes.updated)) {
          if (to.typeName !== "shape") continue;
          const next = to as TLShape;
          if (isGhostShape(next)) continue;
          const wasLabeled = isLabeledBox(from as TLShape);
          const nowLabeled = isLabeledBox(next);
          if (nowLabeled && (!wasLabeled || readShapeText(from as TLShape) !== readShapeText(next))) {
            labelChanged = true;
          }
        }
        for (const record of Object.values(entry.changes.added)) {
          if (record.typeName !== "shape") continue;
          if (isLabeledBox(record as TLShape)) labelChanged = true;
        }
        if (!labelChanged) return;

        const source = getSelectedLabeledBox(editor) ?? getSourceShape(editor);
        if (!source) return;
        if (source.id === activeSourceId.current && hasGhostShapes(editor)) return;

        requestAutocomplete(source);
      },
      { source: "user", scope: "document" }
    );

    return unsub;
  }, [editor, requestAutocomplete]);

  // Tap a ghost to accept it — selection moves to the new box → next autocomplete.
  useEffect(() => {
    const onEvent = (info: TLEventInfo) => {
      if (info.type !== "click") return;
      const hit = editor.getShapeAtPoint(editor.inputs.currentPagePoint, {
        hitInside: true,
        hitLocked: true,
        margin: 8,
        filter: (s) => isGhostShape(s),
      });
      if (!hit || !isGhostShape(hit) || hit.type !== "geo") return;

      internalUpdate.current = true;
      acceptGhost(editor, hit.id);
      internalUpdate.current = false;
      setSuggestion(null);
      activeSourceId.current = hit.id;
      refreshGhostState();
    };

    editor.on("event", onEvent);
    return () => {
      editor.off("event", onEvent);
    };
  }, [editor, refreshGhostState]);

  function acceptFromPanel(label: string) {
    const source = getSourceShape(editor);
    if (!source) return;
    createConnectedBox(editor, source, label);
    dismissGhosts();
    requestAutocomplete();
  }

  return (
    <div style={wrap}>
      {(loading || hasGhosts || suggestion) && (
        <div style={card}>
          {loading ? (
            <div style={hint}>Thinking…</div>
          ) : (
            <>
              {activeSourceLabel && (
                <div style={{ fontSize: 11, color: "#7d8a90", marginBottom: 4 }}>
                  After: <b>{activeSourceLabel}</b>
                  {suggestion?.diagramType ? ` · ${suggestion.diagramType}` : ""}
                </div>
              )}
              {hasGhosts ? (
                <div style={hint}>
                  Click any box to move the cursor · tap a ghost to place
                </div>
              ) : null}
              {suggestion && !hasGhosts && (
                <>
                  <button
                    style={primaryBox}
                    onClick={() => acceptFromPanel(suggestion.next)}
                  >
                    + {suggestion.next}
                  </button>
                  {suggestion.alternatives?.slice(0, 3).map((a) => (
                    <button key={a} style={altBox} onClick={() => acceptFromPanel(a)}>
                      {a}
                    </button>
                  ))}
                </>
              )}
              {hasGhosts && (
                <button style={dismiss} onClick={dismissGhosts}>
                  Dismiss
                </button>
              )}
            </>
          )}
        </div>
      )}
      <div style={{ display: "flex", gap: 8 }}>
        <button style={ghostBtn} onClick={() => saveBoard(editor)}>
          Save
        </button>
        <button
          style={aiBtn}
          onClick={() => {
            dismissGhosts();
            const source = getSourceShape(editor);
            if (source) void runPredict(source);
          }}
          disabled={loading}
        >
          {loading ? "Thinking…" : "✨ Suggest next"}
        </button>
      </div>
    </div>
  );
}

const wrap: React.CSSProperties = {
  position: "absolute",
  right: 14,
  bottom: 14,
  zIndex: 300,
  display: "flex",
  flexDirection: "column",
  gap: 10,
  alignItems: "flex-end",
  pointerEvents: "all",
};
const card: React.CSSProperties = {
  background: "#fff",
  borderRadius: 14,
  padding: 12,
  boxShadow: "0 8px 28px rgba(0,0,0,.16)",
  display: "flex",
  flexDirection: "column",
  gap: 6,
  width: 240,
};
const hint: React.CSSProperties = {
  fontSize: 12,
  color: "#5a6a72",
  lineHeight: 1.4,
};
const baseBox: React.CSSProperties = {
  border: "1px solid #cdd6d9",
  borderRadius: 9,
  padding: "9px 10px",
  fontSize: 13,
  fontWeight: 600,
  cursor: "pointer",
  textAlign: "left",
};
const primaryBox: React.CSSProperties = {
  ...baseBox,
  background: "#2f6b7e",
  color: "#fff",
  border: "none",
};
const altBox: React.CSSProperties = {
  ...baseBox,
  background: "#fff",
  color: "#3a4a52",
};
const dismiss: React.CSSProperties = {
  ...baseBox,
  background: "transparent",
  border: "none",
  color: "#9aa5aa",
  textAlign: "center",
  padding: 4,
  fontWeight: 500,
};
const aiBtn: React.CSSProperties = {
  border: "none",
  borderRadius: 11,
  padding: "11px 14px",
  fontSize: 13,
  fontWeight: 700,
  background: "#2f6b7e",
  color: "#fff",
  cursor: "pointer",
};
const ghostBtn: React.CSSProperties = {
  border: "1px solid #cdd6d9",
  borderRadius: 11,
  padding: "11px 14px",
  fontSize: 13,
  fontWeight: 600,
  background: "#fff",
  color: "#2f6b7e",
  cursor: "pointer",
};
