"use client";

import { useEffect, useState } from "react";

const items = () => Array.from(document.querySelectorAll<HTMLDetailsElement>("details[data-faq-item]"));

/**
 * "Show all answers" / "Hide all answers" for the ROC 2027 Q&A, and a link to one question (/competitions/faq#contact)
 * opens that question. Without JavaScript the questions still open one by one.
 */
export default function FaqControls() {
  const [allOpen, setAllOpen] = useState(false);

  useEffect(() => {
    const sync = () => setAllOpen(items().every((d) => d.open));
    const openFromHash = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      const target = id ? document.getElementById(id) : null;
      if (target instanceof HTMLDetailsElement && target.dataset.faqItem !== undefined) {
        target.open = true;
        target.scrollIntoView({ block: "start" });
      }
      sync();
    };
    openFromHash();
    const list = items();
    list.forEach((d) => d.addEventListener("toggle", sync));
    window.addEventListener("hashchange", openFromHash);
    return () => {
      list.forEach((d) => d.removeEventListener("toggle", sync));
      window.removeEventListener("hashchange", openFromHash);
    };
  }, []);

  return (
    <button
      type="button"
      onClick={() => {
        const next = !allOpen;
        items().forEach((d) => { d.open = next; });
        setAllOpen(next);
      }}
      className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand ring-1 ring-brand/20 hover:bg-brand/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
      data-testid="faq-toggle-all"
    >
      {allOpen ? "Hide all answers" : "Show all answers"}
    </button>
  );
}
