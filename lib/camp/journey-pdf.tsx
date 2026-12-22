/* eslint-disable jsx-a11y/alt-text -- react-pdf Image elements: a PDF image has no alt attribute; each chapter photo carries its description as text. */
/**
 * "The Journey to the ROF December Camp 2026" as a PDF (owner 2026-12-22: "in case someone wants it"): the same book as
 * the web page — a photo cover in ROF blue, the contents, then one chapter after another on notebook paper (ruled lines,
 * a red margin, the ROF logo at the head of every page, blue-ink handwriting in Playpen Sans) with each chapter's photo
 * in ROF blue. Rendered on the server (app/competitions/camp/journey-2026-pdf/route.tsx), like the help guides.
 */
import { Document, Font, Image, Page, Text, View, renderToBuffer } from "@react-pdf/renderer";
import {
  JOURNEY_MOTTO, JOURNEY_PAGES, JOURNEY_PHOTO_ALT, JOURNEY_PROGRESSION, JOURNEY_STAGES, JOURNEY_SUBTITLE, JOURNEY_TAGLINE, JOURNEY_TITLE,
  journeyRoster, type JourneyBlock, type JourneyPage,
} from "./journey-2026";
import type { PublicCampStudent } from "../api/public-camp-list";

/** A4 in points. Every line of text sits on a ruled line: lines every LINE points, text boxes LINE points tall. */
const W = 595.28;
const H = 841.89;
const LINE = 22;
const TOP = LINE * 3;            // where the writing starts (after the letterhead line)
const BOTTOM = LINE * 3;
const MARGIN_X = 62;             // the red margin
const LEFT = MARGIN_X + 16;
const RIGHT = 40;
/** The ruled line sits just under the text's baseline: LINE_OFFSET points below the top of each line box. */
const LINE_OFFSET = 17;

const C = { ink: "#1c3f94", paper: "#f8f7f3", rule: "#b6bdc8", margin: "#e2898b", brand: "#114b9f", brand950: "#0b2545", amber: "#fcd34d", highlight: "#fde68a" };

const BODY = 11.5;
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

/** The cover: ROF blue, the logo, the team photo in ROF blue, the title (laid out top to bottom). */
function Cover({ origin }: { origin: string }) {
  return (
    <Page size="A4" style={{ fontFamily: "Playpen", color: "#ffffff", backgroundColor: C.brand, padding: 48 }}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: "#ffffff", alignItems: "center", justifyContent: "center", marginRight: 12 }}>
          <Image src={`${origin}/logo.png`} style={{ width: 40, height: 40, borderRadius: 20 }} />
        </View>
        <Text style={{ fontSize: 10, fontWeight: 600, letterSpacing: 2, lineHeight: 1.4 }}>RWANDA OLYMPIAD{"\n"}FOUNDATION</Text>
      </View>
      <View style={{ marginTop: 28, height: 290, borderRadius: 12, overflow: "hidden" }}>
        <Image src={`${origin}/home/december-camp-cover.jpg`} style={{ width: "100%", height: 290, objectFit: "cover" }} />
        <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: C.brand, opacity: 0.35 }} />
      </View>
      <Text style={{ marginTop: 30, fontSize: 9.5, fontWeight: 600, letterSpacing: 3, color: C.amber }}>DECEMBER CAMP 2026</Text>
      <Text style={{ marginTop: 10, fontSize: 30, fontWeight: 600, lineHeight: 1.15 }}>{JOURNEY_TITLE}</Text>
      <Text style={{ marginTop: 14, fontFamily: "Newsreader", fontWeight: 500, fontSize: 16, lineHeight: 1.35 }}>{JOURNEY_SUBTITLE}</Text>
      <Text style={{ marginTop: 12, fontSize: 10, lineHeight: 1.6, opacity: 0.85 }}>{JOURNEY_TAGLINE}</Text>
      <View style={{ flexGrow: 1 }} />
      <View style={{ borderTopWidth: 0.8, borderTopColor: "#ffffff", paddingTop: 10, flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={{ fontSize: 9.5, fontWeight: 600 }}>Rwanda Olympiad Foundation (ROF)</Text>
        <Text style={{ fontSize: 9, opacity: 0.85 }}>{JOURNEY_MOTTO}</Text>
      </View>
    </Page>
  );
}

function Contents({ origin }: { origin: string }) {
  return (
    <Page size="A4" style={pageStyle}>
      <Paper origin={origin} />
      <Text style={{ fontSize: 8.5, letterSpacing: 1.5, lineHeight: lh(8.5), opacity: 0.75 }}>THE JOURNEY TO THE ROF DECEMBER CAMP 2026</Text>
      <Text style={{ fontSize: 18, fontWeight: 600, lineHeight: lh(18) }}>Contents</Text>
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

function Photo({ origin, photo }: { origin: string; photo: JourneyPage["photo"] }) {
  const h = LINE * 7;
  return (
    <View style={{ height: h, marginBottom: LINE, borderRadius: 8, overflow: "hidden", position: "relative" }}>
      <Image src={`${origin}/home/${photo}.jpg`} style={{ position: "absolute", top: 0, left: 0, width: "100%", height: h, objectFit: "cover" }} />
      <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: C.brand, opacity: 0.45 }} />
      {/* What the photo shows, for readers who cannot see it. */}
      <Text style={{ position: "absolute", bottom: 4, right: 8, fontSize: 6.5, color: "#ffffff", opacity: 0.85 }}>{JOURNEY_PHOTO_ALT[photo]}</Text>
    </View>
  );
}

function Block({ b, students, origin }: { b: JourneyBlock; students: readonly PublicCampStudent[] | null; origin: string }) {
  const text = { fontSize: BODY, lineHeight: lh(BODY), marginBottom: LINE } as const;
  if ("p" in b) return <Text style={text}>{b.p}</Text>;
  if ("strong" in b) return <Text style={{ ...text, fontWeight: 600 }}>{b.strong}</Text>;
  if ("h" in b) return <Text style={{ fontSize: 13, fontWeight: 600, lineHeight: lh(13) }} minPresenceAhead={LINE * 2}>{b.h}</Text>;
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
  if ("gallery" in b) {
    const h = LINE * 5;
    return (
      <View style={{ flexDirection: "row", marginBottom: LINE }} wrap={false}>
        {b.gallery.map((ph, i) => (
          <View key={ph} style={{ flex: 1, height: h, borderRadius: 6, overflow: "hidden", marginLeft: i ? 8 : 0 }}>
            <Image src={`${origin}/home/${ph}.jpg`} style={{ width: "100%", height: h, objectFit: "cover" }} />
            <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: C.brand, opacity: 0.4 }} />
          </View>
        ))}
      </View>
    );
  }
  if ("roster" in b) {
    if (!students) return <Text style={text}>The list is on the website: lms.rwandaolympiadfoundation.org/competitions/camp/december-2026</Text>;
    const rows = journeyRoster(students, b.roster);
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
      </View>
    );
  }
  return null;
}

function Chapter({ origin, page, last, students }: { origin: string; page: JourneyPage; last: boolean; students: readonly PublicCampStudent[] | null }) {
  return (
    <Page size="A4" style={pageStyle}>
      <Paper origin={origin} />
      <Photo origin={origin} photo={page.photo} />
      <Text style={{ fontSize: 8.5, letterSpacing: 1.5, lineHeight: lh(8.5), opacity: 0.75 }}>{page.kicker.toUpperCase()}</Text>
      <Text style={{ fontSize: 17, fontWeight: 600, lineHeight: lh(17), marginBottom: LINE }}>{page.title}</Text>
      {page.blocks.map((b, i) => <Block key={i} b={b} students={students} origin={origin} />)}
      {last && (
        <View style={{ alignItems: "center" }} wrap={false}>
          <Image src={`${origin}/logo.png`} style={{ width: 30, height: 30, borderRadius: 15, marginBottom: 6 }} />
          <Text style={{ fontSize: BODY, fontWeight: 600, lineHeight: lh(BODY) }}>Rwanda Olympiad Foundation (ROF)</Text>
          <Text style={{ fontSize: 10, lineHeight: lh(10) }}>{JOURNEY_MOTTO}</Text>
        </View>
      )}
    </Page>
  );
}

function JourneyDocument({ origin, students }: { origin: string; students: readonly PublicCampStudent[] | null }) {
  return (
    <Document title={JOURNEY_TITLE} author="Rwanda Olympiad Foundation" subject={JOURNEY_SUBTITLE} language="en">
      <Cover origin={origin} />
      <Contents origin={origin} />
      {JOURNEY_PAGES.map((p, i) => <Chapter key={p.slug} origin={origin} page={p} last={i === JOURNEY_PAGES.length - 1} students={students} />)}
    </Document>
  );
}

export const JOURNEY_PDF_HREF = "/competitions/camp/journey-2026-pdf";
export const JOURNEY_PDF_FILE = "The Journey to the ROF December Camp 2026.pdf";

/** `students`: the public camp list (GET /public/camp-list), or null when it could not be read (the PDF points to the website). */
export async function renderJourneyPdf(origin: string, students: readonly PublicCampStudent[] | null): Promise<Buffer> {
  registerFonts(origin);
  return renderToBuffer(<JourneyDocument origin={origin} students={students} />);
}
