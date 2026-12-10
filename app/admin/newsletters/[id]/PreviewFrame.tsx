'use client';

/**
 * The newsletter as it will look, in a frame that cannot run scripts. The LMS's Content-Security-Policy blocks inline
 * styles in any frame of the page, so the HTML goes in without them (stylesFromHtml) and this component applies them
 * through the CSSOM (element.style and a constructed style sheet), which the policy allows. Photos named rof-image:…
 * become same-origin addresses (built-in photos, the logo, or the uploaded photos fetched with the user's sign-in).
 */
import { useEffect, useRef, useState } from "react";
import { stylesFromHtml, withImageSrcs } from "@/lib/admin/newsletters";

export default function PreviewFrame({ html, files, width }: { html: string; files: ReadonlyMap<string, string>; width: number }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [height, setHeight] = useState(800);

  useEffect(() => {
    const f = frame.current;
    const doc = f?.contentDocument;
    const win = f?.contentWindow as (Window & typeof globalThis) | null | undefined;
    if (!loaded || !doc || !win) return;
    const { html: bare, styles, css } = stylesFromHtml(html);
    const parsed = new DOMParser().parseFromString(withImageSrcs(bare, files), "text/html");
    const body = doc.importNode(parsed.body, true);
    doc.documentElement.replaceChild(body, doc.body);
    for (const el of [doc.body, ...doc.body.querySelectorAll<HTMLElement>("[data-nl-style]")]) {
      const i = el.getAttribute("data-nl-style");
      if (i === null) continue;
      el.style.cssText = withImageSrcs(styles[Number(i)] ?? "", files);
      el.removeAttribute("data-nl-style");
    }
    // Links open nothing inside the preview.
    for (const a of doc.querySelectorAll("a")) a.addEventListener("click", (e) => e.preventDefault());
    const sheet = new win.CSSStyleSheet();
    sheet.replaceSync(withImageSrcs(css, files));
    doc.adoptedStyleSheets = [sheet];
    const measure = () => setHeight(Math.max(400, doc.documentElement.scrollHeight));
    measure();
    const imgs = [...doc.images];
    imgs.forEach((img) => img.addEventListener("load", measure));
    const t = window.setTimeout(measure, 300);
    return () => { window.clearTimeout(t); imgs.forEach((img) => img.removeEventListener("load", measure)); };
  }, [html, files, loaded, width]);

  return (
    <iframe
      ref={frame}
      title="Preview of the newsletter"
      sandbox="allow-same-origin"
      srcDoc="<!doctype html><html lang='en'><head><meta charset='utf-8'></head><body></body></html>"
      onLoad={() => setLoaded(true)}
      className="mx-auto block border-0 bg-white transition-[width]"
      style={{ width, height, maxWidth: "100%" }}
    />
  );
}
