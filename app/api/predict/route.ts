import Anthropic from "@anthropic-ai/sdk";

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const SYSTEM = `You are an autocomplete engine for a diagramming whiteboard.
The user marks one box as ACTIVE — predict what should come NEXT after that specific box,
not necessarily the last box on the board. Think like code autocomplete at the cursor.
First infer the diagram type, then predict the most likely next box from the ACTIVE box,
a short edge label on that connection, and 1 to 3 alternatives (4 options max total).
Keep box text under 4 words. Reply with ONLY valid JSON, no markdown, no prose.
Schema: {"diagramType":"","next":"","edgeLabel":"","alternatives":["","",""]}`;

export async function POST(req: Request) {
  try {
    const { boxes } = await req.json();

    const msg = await anthropic.messages.create({
      // Haiku is fast + cheap, which is what autocomplete wants.
      // Swap to "claude-sonnet-4-6" for stronger reasoning on complex diagrams.
      model: "claude-haiku-4-5-20251001",
      max_tokens: 200,
      system: SYSTEM,
      messages: [
        { role: "user", content: `${boxes}\n\nPredict the next box after the ACTIVE box.` },
      ],
    });

    const text = msg.content
      .filter((b: any) => b.type === "text")
      .map((b: any) => b.text)
      .join("");

    const json = JSON.parse(text.replace(/```json|```/g, "").trim());
    return Response.json(json);
  } catch (err: any) {
    console.error(err);
    return Response.json({ error: err?.message ?? "prediction failed" }, { status: 500 });
  }
}
