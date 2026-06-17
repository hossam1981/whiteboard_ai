export const metadata = {
  title: "AI Whiteboard",
  description: "A whiteboard that predicts your next box.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0 }}>{children}</body>
    </html>
  );
}
