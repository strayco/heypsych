"use client";

/**
 * Global error boundary.
 *
 * Renders when the root layout itself fails, so neither the site stylesheet
 * nor its fonts can be relied on. Everything is inline and self-contained,
 * in the same paper, ink, evergreen and serif as the rest of HeyPsych, with
 * the signpost from the not-found page, a plain search form and the crisis
 * line.
 */

import { useEffect } from "react";
import { BrandMark } from "@/components/brand/Wordmark";
import { ILLUSTRATIONS } from "@/lib/illustrations/registry";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Global error:", error);
  }, [error]);

  const serif = '"Newsreader", "Iowan Old Style", Georgia, serif';
  const sans = 'ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif';
  const art = ILLUSTRATIONS["not-found"];

  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#FBF9F4", color: "#1F2522", fontFamily: sans }}>
        <main
          style={{
            minHeight: "100vh",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 20,
            boxSizing: "border-box",
          }}
        >
          <div style={{ width: "100%", maxWidth: 600 }}>
            <div style={{ borderRadius: 28, overflow: "hidden", background: "#E3ECF4", marginBottom: 28 }}>
              {/* A plain img: the image pipeline may be part of what failed. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={art.src} alt="" width={art.width} height={art.height} style={{ display: "block", width: "100%", height: 200, objectFit: "cover", objectPosition: "50% 60%" }} />
            </div>
            <BrandMark size={40} />
            <h1
              style={{
                fontFamily: serif,
                fontWeight: 600,
                fontSize: 40,
                lineHeight: 1.08,
                letterSpacing: "-0.022em",
                margin: "18px 0 12px",
              }}
            >
              HeyPsych didn&apos;t load properly.
            </h1>
            <p style={{ fontSize: 17, lineHeight: 1.6, color: "#4D5550", margin: 0 }}>Something went wrong on our side. Reloading usually fixes it.</p>
            <div style={{ display: "flex", gap: 12, marginTop: 28, flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={reset}
                style={{
                  border: 0,
                  borderRadius: 999,
                  background: "#17432F",
                  color: "#FFFFFF",
                  fontSize: 15,
                  fontWeight: 600,
                  minHeight: 48,
                  padding: "0 22px",
                  cursor: "pointer",
                }}
              >
                Try again
              </button>
              {/* A full page load is intended here: the root layout has failed,
                  so client-side navigation cannot be relied on. */}
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a
                href="/"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  borderRadius: 999,
                  border: "1px solid #E2DBCC",
                  background: "#FFFFFF",
                  color: "#1F2522",
                  fontSize: 15,
                  fontWeight: 600,
                  minHeight: 46,
                  padding: "0 22px",
                  textDecoration: "none",
                }}
              >
                Go home
              </a>
            </div>
            <form action="/search" method="get" role="search" style={{ marginTop: 24, display: "flex", gap: 8 }}>
              <label htmlFor="global-error-search" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>
                Search HeyPsych
              </label>
              <input
                id="global-error-search"
                name="q"
                type="search"
                placeholder="Search conditions, treatments, care"
                style={{ flex: 1, minWidth: 0, minHeight: 48, borderRadius: 999, border: "1px solid #E2DBCC", background: "#FFFFFF", padding: "0 18px", fontSize: 16, color: "#1F2522" }}
              />
              <button type="submit" style={{ border: 0, borderRadius: 999, background: "#1E5640", color: "#FFFFFF", fontSize: 15, fontWeight: 600, padding: "0 18px", cursor: "pointer" }}>
                Search
              </button>
            </form>
            <p style={{ fontSize: 15, lineHeight: 1.6, color: "#4D5550", marginTop: 28 }}>
              Need help right now?{" "}
              <a href="tel:988" style={{ color: "#80422F", fontWeight: 600 }}>
                Call or text 988
              </a>{" "}
              in the US, any time.
            </p>
          </div>
        </main>
      </body>
    </html>
  );
}
