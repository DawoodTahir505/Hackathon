import type { Metadata } from "next"
import "./globals.css"
import "./journey.css"
import "./planner.css"
import "./boarding.css"
export const metadata: Metadata = {
  title: "Safar Saathi · Karachi bus planner",
  description: "Find an affordable bus journey in Karachi, compare fares and browse bus stops.",
  icons: { icon: "/favicon.svg" },
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="stylesheet" href="/vendor/leaflet.css" />
      </head>
      <body>{children}</body>
    </html>
  )
}
