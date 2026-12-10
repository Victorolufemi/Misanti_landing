"use client";

import { usePathname } from "next/navigation";
import Script from "next/script";
import { useEffect, useRef } from "react";

/**
 * Meta (Facebook) Pixel — "MVL Sign-up Pixel" in the Misanti Agency business.
 * Override with NEXT_PUBLIC_META_PIXEL_ID; set it to "off" to disable.
 * Events: PageView on every page (including client-side navigation to /thank-you)
 * and Lead when someone joins the waitlist (see trackLead).
 */
const PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || "1671587854619075";
const enabled = PIXEL_ID !== "off";

type Fbq = (...args: unknown[]) => void;
const fbq = (): Fbq | undefined => (typeof window === "undefined" ? undefined : (window as { fbq?: Fbq }).fbq);

export function trackLead(source: string) {
  fbq()?.("track", "Lead", { content_name: "Under 1M Media Vendor List waitlist", content_category: source });
}

export function MetaPixel() {
  const pathname = usePathname();
  const first = useRef(true);

  // The base code sends the first PageView; later route changes send their own.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    fbq()?.("track", "PageView");
  }, [pathname]);

  if (!enabled) return null;
  return (
    <>
      <Script id="meta-pixel" strategy="afterInteractive">
        {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('init','${PIXEL_ID}');fbq('track','PageView');`}
      </Script>
      <noscript>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          height="1"
          width="1"
          style={{ display: "none" }}
          alt=""
          src={`https://www.facebook.com/tr?id=${PIXEL_ID}&ev=PageView&noscript=1`}
        />
      </noscript>
    </>
  );
}
