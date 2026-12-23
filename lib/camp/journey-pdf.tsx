/* eslint-disable jsx-a11y/alt-text -- react-pdf Image elements: a PDF image has no alt attribute; each chapter photo carries its description as text. */
/**
 * "The Journey to the ROF December Camp 2026" as a PDF (owner 2026-12-22: "in case someone wants it"): the same book as
 * the web page — a photo cover in ROF blue, the contents, then one chapter after another on notebook paper (ruled lines,
 * a red margin, the ROF logo at the head of every page, blue-ink handwriting in Playpen Sans) with each chapter's photo
 * in ROF blue. Rendered on the server (app/competitions/camp/journey-2026-pdf/route.tsx), like the help guides.
 */
import { Document, Font, Image, Link, Page, Text, View, renderToBuffer } from "@react-pdf/renderer";
import {
  JOURNEY_MOTTO, JOURNEY_PAGES, JOURNEY_PHOTO_ALT, JOURNEY_PROGRESSION, JOURNEY_STAGES, JOURNEY_SUBTITLE, JOURNEY_TAGLINE, JOURNEY_TITLE,
  JOURNEY_CAMP_STUDENTS, JOURNEY_LINKS, JOURNEY_SITE, journeyPhotoSlot, journeyRoster, type JourneyBlock, type JourneyPage, type JourneyPhoto,
} from "./journey-2026";

/** A4 in points. Every line of text sits on a ruled line: lines every LINE points, text boxes LINE points tall. */
const W = 595.28;
const H = 841.89;
const LINE = 21;
const TOP = LINE * 3;            // where the writing starts (after the letterhead line)
const BOTTOM = LINE * 3;
const MARGIN_X = 62;             // the red margin
const LEFT = MARGIN_X + 16;
const RIGHT = 40;
/** The ruled line sits just under the text's baseline: LINE_OFFSET points below the top of each line box. */
const LINE_OFFSET = 16.2;

const C = { ink: "#1c3f94", paper: "#f8f7f3", rule: "#b6bdc8", margin: "#e2898b", brand: "#114b9f", brand950: "#0b2545", amber: "#fcd34d", highlight: "#fde68a" };

const BODY = 11;
const lh = (size: number, lines = 1) => (LINE * lines) / size;

let fontsReady = false;
function registerFonts(origin: string) {
  if (fontsReady) return;
  Font.register({ family: "Playpen", fonts: [
    { src: `${origin}/fonts/PlaypenSans-400.ttf`, fontWeight: 400 },
    { src: `${origin}/fonts/PlaypenSans-600.ttf`, fontWeight: 600 },
  ] });
  Font.register({ family: "Newsreader", fonts: [
    { src: `${origin}/fonts/Newsreader-500.ttf`, fontWeight: 500 },
    { src: `${origin}/fonts/Newsreader-600.ttf`, fontWeight: 600 },
  ] });
  Font.registerHyphenationCallback((word) => [word]);
  fontsReady = true;
}

/** The notebook paper behind every page: ruled lines, the red margin, the logo line and the page number. */
function Paper({ origin }: { origin: string }) {
  const lines = Math.floor((H - LINE_OFFSET) / LINE) + 1;
  return (
    <>
      <View fixed style={{ position: "absolute", top: 0, left: 0, width: W, height: H, backgroundColor: C.paper }} />
      {Array.from({ length: lines }, (_, k) => (
        <View key={k} fixed style={{ position: "absolute", left: 0, width: W, top: LINE_OFFSET + k * LINE, height: 0.6, backgroundColor: C.rule }} />
      ))}
      <View fixed style={{ position: "absolute", top: 0, bottom: 0, left: MARGIN_X, width: 1.2, backgroundColor: C.margin }} />
      {/* The ROF logo at the head of every page, written on the first full line. */}
      <View fixed style={{ position: "absolute", top: LINE, left: LEFT, right: RIGHT, height: LINE, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Image src={`${origin}/logo.png`} style={{ width: 16, height: 16, borderRadius: 8, marginRight: 6 }} />
          <Text style={{ fontFamily: "Playpen", fontSize: 9, color: C.ink }}>Rwanda Olympiad Foundation</Text>
        </View>
        <Text style={{ fontFamily: "Playpen", fontSize: 9, color: C.ink }}>December Camp 2026</Text>
      </View>
      <View fixed style={{ position: "absolute", top: H - LINE * 2, left: LEFT, right: RIGHT, height: LINE, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Text style={{ fontFamily: "Playpen", fontSize: 8, color: C.ink, opacity: 0.7 }}>{JOURNEY_TITLE}</Text>
        <Text style={{ fontFamily: "Playpen", fontSize: 8, color: C.ink, opacity: 0.7 }} render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
      </View>
    </>
  );
}

const pageStyle = { fontFamily: "Playpen", fontSize: BODY, color: C.ink, paddingTop: TOP, paddingBottom: BOTTOM, paddingLeft: LEFT, paddingRight: RIGHT } as const;

/** The cover (owner's design 2026-12-22): a white header with the ROF logo, the team photo in full colour, the title and the ROF pillars. */
function Cover({ origin }: { origin: string }) {
  const pillar = { flex: 1, backgroundColor: "#f3f5fa", borderRadius: 5, paddingVertical: 8, textAlign: "center", fontSize: 9, fontWeight: 600, color: C.brand950 } as const;
  return (
    <Page size="A4" style={{ fontFamily: "Playpen", color: "#1a1b21", backgroundColor: "#ffffff" }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 40, paddingVertical: 22, borderBottomWidth: 0.8, borderBottomColor: "#d1d5e2" }}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Image src={`${origin}/logo.png`} style={{ width: 32, height: 32, borderRadius: 16, marginRight: 9 }} />
          <View>
            <Text style={{ fontSize: 11, fontWeight: 600, letterSpacing: 1, color: C.brand950 }}>RWANDA OLYMPIAD</Text>
            <Text style={{ fontSize: 8, letterSpacing: 2, color: "#64748b" }}>FOUNDATION</Text>
          </View>
        </View>
        <Text style={{ fontSize: 9, fontWeight: 600, color: C.brand950, backgroundColor: "#d9e2ff", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 }}>December Camp 2026</Text>
      </View>
      <Image src={`${origin}/home/december-camp-cover.jpg`} style={{ width: W, height: 330, objectFit: "cover" }} />
      <View style={{ paddingHorizontal: 40, paddingTop: 30, flexGrow: 1 }}>
        <Text style={{ alignSelf: "flex-start", fontSize: 9, fontWeight: 600, color: C.brand950, backgroundColor: "#d9e2ff", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 }}>56,000+ Students Nationwide</Text>
        <Text style={{ marginTop: 14, fontSize: 24, fontWeight: 600, lineHeight: 1.2, color: C.brand }}>{JOURNEY_TITLE}</Text>
        <Text style={{ marginTop: 10, fontSize: 13, fontWeight: 600, lineHeight: 1.4 }}>{JOURNEY_SUBTITLE}</Text>
        <Text style={{ marginTop: 10, fontSize: 10.5, lineHeight: 1.6, color: "#434751" }}>{JOURNEY_TAGLINE}</Text>
      </View>
      <View style={{ marginHorizontal: 40, marginBottom: 36, paddingTop: 14, borderTopWidth: 0.8, borderTopColor: "#d1d5e2" }}>
        <View style={{ flexDirection: "row" }}>
          <Text style={pillar}>Identifying Talent</Text>
          <Text style={{ ...pillar, marginHorizontal: 8 }}>Nurturing Excellence</Text>
          <Text style={pillar}>Representing Rwanda</Text>
        </View>
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 12 }}>
          <Text style={{ fontSize: 9.5, fontWeight: 600 }}>Rwanda Olympiad Foundation (ROF)</Text>
          <Text style={{ fontSize: 9, color: "#64748b" }}>Math · Physics · Computing</Text>
        </View>
      </View>
    </Page>
  );
}

function Contents({ origin }: { origin: string }) {
  return (
    <Page size="A4" style={pageStyle}>
      <Paper origin={origin} />
      <Text style={{ fontSize: 8.5, letterSpacing: 1.5, lineHeight: lh(8.5), opacity: 0.75 }}>THE JOURNEY TO THE ROF DECEMBER CAMP 2026</Text>
      <Text style={{ fontSize: 16, fontWeight: 600, lineHeight: lh(16) }}>Contents</Text>
      <View style={{ marginTop: LINE }}>
        {JOURNEY_PAGES.map((p) => (
          <View key={p.slug} style={{ flexDirection: "row" }}>
            <Text style={{ width: 92, fontSize: 9, lineHeight: lh(9), opacity: 0.75 }}>{p.kicker}</Text>
            <Text style={{ flex: 1, fontSize: BODY, lineHeight: lh(BODY) }}>{p.title}</Text>
          </View>
        ))}
      </View>
    </Page>
  );
}

/** The caption band across the bottom of a photo, in ROF blue (owner 2026-12-22). */
function Caption({ text, size }: { text: string; size: number }) {
  return (
    <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: "rgba(11, 37, 69, 0.85)", paddingHorizontal: 8, paddingVertical: 5 }}>
      <Text style={{ fontSize: size, fontWeight: 600, color: "#ffffff", lineHeight: 1.3 }}>{text}</Text>
    </View>
  );
}

function Photo({ origin, photo }: { origin: string; photo: JourneyPhoto }) {
  const h = LINE * 7;
  return (
    <View style={{ height: h, marginBottom: LINE, borderRadius: 8, overflow: "hidden", position: "relative" }}>
      <Image src={`${origin}/home/${photo}.jpg`} style={{ position: "absolute", top: 0, left: 0, width: "100%", height: h, objectFit: "cover" }} />
      <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: C.brand, opacity: 0.35 }} />
      <Caption text={JOURNEY_PHOTO_ALT[photo]} size={10} />
    </View>
  );
}

function Block({ b, origin }: { b: JourneyBlock; origin: string }) {
  const text = { fontSize: BODY, lineHeight: lh(BODY), marginBottom: LINE } as const;
  if ("p" in b) return <Text style={text}>{b.p}</Text>;
  if ("strong" in b) return <Text style={{ ...text, fontWeight: 600 }}>{b.strong}</Text>;
  if ("h" in b) return <Text style={{ fontSize: 12, fontWeight: 600, lineHeight: lh(12) }} minPresenceAhead={LINE * 2}>{b.h}</Text>;
  if ("list" in b) {
    return (
      <View style={{ marginBottom: LINE }}>
        {b.list.map((li) => (
          <View key={li} style={{ flexDirection: "row" }} wrap={false}>
            <Text style={{ width: 12, fontSize: BODY, lineHeight: lh(BODY) }}>–</Text>
            <Text style={{ flex: 1, fontSize: BODY, lineHeight: lh(BODY) }}>{li}</Text>
          </View>
        ))}
      </View>
    );
  }
  if ("stat" in b) {
    return (
      <View style={{ height: LINE, marginBottom: LINE, flexDirection: "row" }}>
        <View style={{ borderWidth: 1.2, borderColor: C.ink, borderRadius: 10, paddingHorizontal: 8, height: LINE - 2, marginTop: 1, justifyContent: "center" }}>
          <Text style={{ fontSize: BODY, lineHeight: 1 }}>{b.stat}</Text>
        </View>
      </View>
    );
  }
  if ("callout" in b) return <Text style={{ ...text, backgroundColor: C.highlight }}>{b.callout}</Text>;
  if ("quote" in b) return <Text style={{ ...text, fontWeight: 600, textAlign: "center" }}>“{b.quote}”</Text>;
  if ("glance" in b) {
    return (
      <View style={{ marginBottom: LINE }}>
        {JOURNEY_STAGES.map((s, i) => (
          <View key={s.stage} style={{ flexDirection: "row", height: LINE }} wrap={false}>
            <Text style={{ width: 18, fontSize: BODY, lineHeight: lh(BODY) }}>{i + 1}.</Text>
            <Text style={{ fontSize: BODY, lineHeight: lh(BODY) }}>{s.stage}</Text>
            <View style={{ flex: 1, borderBottomWidth: 1, borderBottomColor: C.ink, borderStyle: "dotted", opacity: 0.45, marginHorizontal: 6, marginBottom: 7 }} />
            <Text style={{ fontSize: /^\d/.test(s.students) ? BODY : 9.5, fontWeight: /^\d/.test(s.students) ? 600 : 400, lineHeight: lh(/^\d/.test(s.students) ? BODY : 9.5) }}>{s.students}</Text>
          </View>
        ))}
      </View>
    );
  }
  if ("flow" in b) {
    return (
      <View style={{ marginBottom: LINE }}>
        {JOURNEY_PROGRESSION.map((s, i) => (
          <View key={s.stage} wrap={false}>
            <Text style={{ fontSize: BODY, lineHeight: lh(BODY) }}><Text style={{ fontWeight: 600 }}>{s.stage}</Text> — {s.focus}</Text>
            <Text style={{ fontSize: 10, lineHeight: lh(10), paddingLeft: 12, opacity: 0.9 }}>{s.detail}</Text>
            {i < JOURNEY_PROGRESSION.length - 1 && <Text style={{ fontSize: BODY, lineHeight: lh(BODY), paddingLeft: 12 }}>↓</Text>}
          </View>
        ))}
      </View>
    );
  }
  if ("figure" in b) return <Photo origin={origin} photo={b.figure} />;
  if ("gallery" in b) {
    const h = LINE * 5;
    return (
      <View style={{ flexDirection: "row", marginBottom: LINE }} wrap={false}>
        {b.gallery.map((ph, i) => (
          <View key={ph} style={{ flex: 1, height: h, borderRadius: 6, overflow: "hidden", marginLeft: i ? 8 : 0 }}>
            <Image src={`${origin}/home/${ph}.jpg`} style={{ width: "100%", height: h, objectFit: "cover" }} />
            <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: C.brand, opacity: 0.35 }} />
            <Caption text={JOURNEY_PHOTO_ALT[ph]} size={8} />
          </View>
        ))}
      </View>
    );
  }
  if ("signature" in b) {
    return (
      <View style={{ marginBottom: LINE, alignItems: "flex-end" }} wrap={false}>
        <Text style={{ fontSize: 10, lineHeight: lh(10) }}>With best wishes,</Text>
        <Text style={{ fontSize: 13, fontWeight: 600, lineHeight: lh(13) }}>{b.signature.org}</Text>
      </View>
    );
  }
  if ("links" in b) {
    return (
      <View style={{ marginBottom: LINE }}>
        {JOURNEY_LINKS.filter((l) => b.links === true || b.links.includes(l.href)).map((l) => (
          <Text key={l.href} style={{ fontSize: BODY, lineHeight: lh(BODY) }}>
            –  <Link src={`${JOURNEY_SITE}${l.href}`} style={{ color: C.ink }}>{l.label}</Link>
          </Text>
        ))}
      </View>
    );
  }
  if ("roster" in b) {
    const rows = journeyRoster(JOURNEY_CAMP_STUDENTS, b.roster);
    return (
      <View style={{ marginBottom: LINE }}>
        {rows.map((r, i) => (
          <View key={r.name} style={{ flexDirection: "row" }} wrap={false}>
            <Text style={{ width: 24, fontSize: BODY, lineHeight: lh(BODY), textAlign: "right", marginRight: 6 }}>{i + 1}.</Text>
            <Text style={{ flex: 1, fontSize: BODY, lineHeight: lh(BODY) }}>
              <Text style={{ fontWeight: 600 }}>{r.name}</Text>{r.school ? ` — ${r.school}` : ""}{r.level ? ` · ${r.level}` : ""}
            </Text>
          </View>
        ))}
        <Text style={{ fontSize: BODY, lineHeight: lh(BODY), fontWeight: 600 }}>
          <Link src={`${JOURNEY_SITE}/competitions/camp/december-2026`} style={{ color: C.ink }}>See the full December 2026 Camp List: {JOURNEY_SITE.replace("https://", "")}/competitions/camp/december-2026</Link>
        </Text>
      </View>
    );
  }
  return null;
}

/**
 * One chapter, flowing on from the one before (owner 2026-12-23: no empty pages, as little empty space as possible, "a
 * serious book"): a chapter starts two lines below the previous one, never as a lone title at the foot of a page; the
 * letters (no chapter label) each start on a fresh page.
 */
function Chapter({ origin, page, first, last }: { origin: string; page: JourneyPage; first: boolean; last: boolean }) {
  const letter = !page.kicker;
  return (
    <View break={letter && !first} style={{ marginTop: first || letter ? 0 : LINE * 2 }}>
      {/* The heading keeps at least four lines of text under it on the same page. */}
      <View minPresenceAhead={LINE * 4} wrap={false}>
        {page.kicker ? <Text style={{ fontSize: 8.5, letterSpacing: 1.5, lineHeight: lh(8.5), opacity: 0.75 }}>{page.kicker.toUpperCase()}</Text> : null}
        <Text style={{ fontSize: 16, fontWeight: 600, lineHeight: lh(16), marginBottom: LINE }}>{page.title}</Text>
      </View>
      {page.blocks.map((b, i) => (
        <View key={i}>
          {page.photo && i === journeyPhotoSlot(page.blocks) && <Photo origin={origin} photo={page.photo} />}
          <Block b={b} origin={origin} />
        </View>
      ))}
      {last && (
        <View style={{ alignItems: "center" }} wrap={false}>
          <Image src={`${origin}/logo.png`} style={{ width: 30, height: 30, borderRadius: 15, marginBottom: 6 }} />
          <Text style={{ fontSize: BODY, fontWeight: 600, lineHeight: lh(BODY) }}>Rwanda Olympiad Foundation (ROF)</Text>
          <Text style={{ fontSize: 10, lineHeight: lh(10) }}>{JOURNEY_MOTTO}</Text>
        </View>
      )}
    </View>
  );
}

function JourneyDocument({ origin }: { origin: string }) {
  // Owner 2026-12-23: read like a book — PDF readers that follow it open the cover alone, then two pages side by side.
  return (
    <Document title={JOURNEY_TITLE} author="Rwanda Olympiad Foundation" subject={JOURNEY_SUBTITLE} language="en" pageLayout="twoPageRight" pageMode="useNone">
      <Cover origin={origin} />
      <Contents origin={origin} />
      {/* The chapters flow one after another on the notebook pages (one page run, no empty pages). */}
      <Page size="A4" style={pageStyle} wrap>
        <Paper origin={origin} />
        {JOURNEY_PAGES.map((p, i) => <Chapter key={p.slug} origin={origin} page={p} first={i === 0} last={i === JOURNEY_PAGES.length - 1} />)}
      </Page>
    </Document>
  );
}

export const JOURNEY_PDF_HREF = "/competitions/camp/journey-2026-pdf";
export const JOURNEY_PDF_FILE = "The Journey to the ROF December Camp 2026.pdf";

export async function renderJourneyPdf(origin: string): Promise<Buffer> {
  registerFonts(origin);
  return renderToBuffer(<JourneyDocument origin={origin} />);
}
