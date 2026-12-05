import type { Metadata } from "next";
import { IBM_Plex_Sans, IBM_Plex_Mono } from "next/font/google";
import "./mockup.css";

const plex = IBM_Plex_Sans({ variable: "--font-plex", subsets: ["latin"], weight: ["400", "500", "600"] });
const plexMono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["500"] });

export const metadata: Metadata = { title: "App mockup – Ramesh's Records (synthetic)", robots: { index: false } };

export default function MockupLayout({ children }: LayoutProps<"/mockup">) {
  return <div className={`mk ${plex.variable} ${plexMono.variable}`}>{children}</div>;
}
