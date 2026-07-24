import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { GoogleAnalytics } from "@next/third-parties/google";
import "./globals.css";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { PublicChrome } from "@/components/site/PublicChrome";
import { JsonLd } from "@/lib/seo/JsonLd";
import { graph, organizationNode, webSiteNode } from "@/lib/seo/schema";

// Brand guide §06: kickr uses the system font — SF Pro on Apple, system-ui
// elsewhere — for a native feel. No webfont; the stack lives in globals.css.
export const viewport: Viewport = {
  themeColor: "#1ca861", // brand guide §09: browser theme-color
};

export const metadata: Metadata = {
  metadataBase: new URL("https://getkickr.com"),
  title: {
    default: "kickr — pickup soccer, sorted",
    template: "%s · kickr",
  },
  description:
    "kickr connects players with reliable pickup soccer near them, and gives facilities a booking engine that keeps fields full.",
  openGraph: {
    title: "kickr — pickup soccer, sorted",
    description:
      "Reliable pickup soccer for players. A booking engine that fills empty field hours for facilities.",
    url: "https://getkickr.com",
    siteName: "kickr",
    type: "website",
  },
  // Images (opengraph-image / icon / apple-icon) are auto-wired by Next from the
  // files in app/. We only declare the Twitter card type here; it falls back to
  // the Open Graph image.
  twitter: {
    card: "summary_large_image",
    title: "kickr — pickup soccer, sorted",
    description:
      "Reliable pickup soccer for players. A booking engine that fills empty field hours for facilities.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        {/* Without JS, scroll-reveal elements never fire — force them visible. */}
        <noscript>
          <style>{`[data-reveal]{opacity:1!important;transform:none!important}`}</style>
        </noscript>
        {/* Site-wide entities; page-level graphs reference these by @id. */}
        <JsonLd data={graph(organizationNode(), webSiteNode())} />
        {/* Portal routes (/admin, /login) bring their own chrome. */}
        <PublicChrome>
          <SiteHeader />
        </PublicChrome>
        <main className="flex-1">{children}</main>
        <PublicChrome>
          <SiteFooter />
        </PublicChrome>
      </body>
      {/* GA4 via Google tag (gtag.js). Loads after hydration and tracks
          App Router client-side route changes automatically. Production only
          so local dev traffic stays out of the GA4 property. */}
      {process.env.NODE_ENV === "production" && (
        <>
          <GoogleAnalytics gaId="G-M03CE9QXR9" />
          {/* Microsoft Clarity (gtag.js-style loader). afterInteractive so it
              loads post-hydration without blocking first paint. */}
          <Script id="ms-clarity" strategy="afterInteractive">
            {`(function(c,l,a,r,i,t,y){
        c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
        t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
        y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
    })(window, document, "clarity", "script", "xrd2yhcdhf");`}
          </Script>
        </>
      )}
    </html>
  );
}
