import type { Metadata } from "next";
import { SockDesigner } from "./sock-designer";

// Hidden page: share the link with teams directly. Not in the menu, the sitemap or search results.
export const metadata: Metadata = {
  title: "Design your own socks",
  description: "Design custom crew grip socks for your team or club. Pick colours, drop in your logo and choose a grip pattern.",
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
};

export default function DesignPage() {
  return <SockDesigner />;
}
