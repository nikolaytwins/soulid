import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Soul ID",
  description: "Personal pentagram by date of birth"
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#F6F3F3"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return children;
}
