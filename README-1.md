# AI Whiteboard — starter

A whiteboard (tldraw) that predicts your next box. tldraw handles all the canvas
plumbing (zoom, pan, shapes, connectors, resize, undo). The only custom part is the
AI prediction — exactly what makes this yours.

## What's here

```
app/
  page.tsx              mounts the canvas (client-only)
  api/predict/route.ts  server route — calls the model, returns next-box JSON
components/
  Whiteboard.tsx        tldraw canvas + "✨ Suggest next" panel + Save
lib/
  boardText.ts          reads shapes on the board into plain text for the model
  createBox.ts          drops a new connected box when you accept a suggestion
  predict.ts            client → /api/predict
  supabase.ts           optional: save/load board snapshots
```

## Run it

1. Install:
   ```
   npm install
   ```
2. Add your key:
   ```
   cp .env.example .env.local
   ```
   Put your Anthropic key in `ANTHROPIC_API_KEY`. (Supabase vars are optional.)
3. Start:
   ```
   npm run dev
   ```
   Open http://localhost:3000

## How it works

- Draw a few boxes (double-click a box to label it).
- Tap **✨ Suggest next**. The board's text is sent to `/api/predict`, the model
  infers the diagram type and returns the most likely next box + alternatives.
- Tap a suggestion to drop it on the canvas, connected to the last/selected box.

## Things to tune

- **Model:** `app/api/predict/route.ts` uses Haiku for speed. Swap to
  `claude-sonnet-4-6` for harder diagrams.
- **Arrow auto-connect:** `lib/createBox.ts` draws the connector inside a
  `try/catch`. tldraw's arrow-binding API shifts between versions — if connectors
  don't draw on your installed version, that's the one spot to adjust.
- **tldraw text format:** `boardText.ts` reads both `richText` and `text` props so
  it works across versions.

## Optional: Supabase saving

Create a table:
```sql
create table boards (
  id text primary key,
  snapshot jsonb
);
```
Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` to `.env.local`,
then the **Save** button persists the board (and it reloads on refresh).

## Next steps to build

- Background prefetch: fire the prediction as soon as a box is placed, reveal on pause.
- Ghost rendering: show the suggestion as a faded shape on the canvas (custom tldraw
  shape util) instead of a side panel, with Tab/tap to accept.
- "Finish the flow": ask the model for all remaining boxes at once.
