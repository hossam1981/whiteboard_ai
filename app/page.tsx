import dynamic from "next/dynamic";

// tldraw must run on the client only
const Whiteboard = dynamic(() => import("@/components/Whiteboard"), { ssr: false });

export default function Page() {
  return (
    <main style={{ position: "fixed", inset: 0 }}>
      <Whiteboard />
    </main>
  );
}
