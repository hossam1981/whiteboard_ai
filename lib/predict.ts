export type Prediction = {
  diagramType: string;
  next: string;
  edgeLabel: string;
  alternatives: string[];
};

export async function predictNext(prompt: string): Promise<Prediction> {
  const res = await fetch("/api/predict", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ boxes: prompt }),
  });
  if (!res.ok) throw new Error("Prediction request failed");
  return res.json();
}
