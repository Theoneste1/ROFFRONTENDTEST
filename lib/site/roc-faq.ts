/**
 * The Rwanda Olympiad Competition 2027 questions and answers, shown publicly at /competitions/faq (owner 2026-12-11).
 * The text follows the owner's "ROC 2027 Q&A" predefined e-mail as edited in production (2026-12-11). Update both
 * together.
 */

/** Text, or a link inside a sentence. Links to the LMS itself start with "/"; other links are full https addresses. */
export type FaqInline = string | { text: string; href: string };

export type FaqBlock =
  | { kind: "p"; parts: FaqInline[] }
  | { kind: "list"; items: FaqInline[][] }
  | { kind: "table"; head: string[]; rows: string[][] }
  | { kind: "defs"; items: { term: string; text: string }[] }
  | { kind: "contact"; title: string; lines: string[] };

export interface FaqItem {
  id: string;
  question: string;
  short: string;
  blocks: FaqBlock[];
}

export const FAQ_PATH = "/competitions/faq";

export const ROC_FAQ_TITLE = "ROC 2027 questions and answers";

export const ROC_FAQ_INTRO = [
  "The Rwanda Olympiad Competition (ROC) is organised by the Rwanda Olympiad Foundation to identify and nurture talented students across Rwanda through mathematics and other Olympiad disciplines.",
  "These answers cover the competition's objectives, eligibility, registration, examination procedures, important dates, teachers' responsibilities and the support available. They are a reference for teachers, school representatives, students, parents and everyone interested. For anything not covered here, use the contacts in questions 12, 13 and 21.",
];

/** The three rounds, for the summary at the top of the page. */
export const ROC_ROUNDS = [
  { round: "Round 1", date: "15 January 2027", format: "Multiple choice", place: "At school" },
  { round: "Round 2", date: "12 February 2027", format: "Multiple choice", place: "At school" },
  { round: "Round 3", date: "14 May 2027", format: "Open-ended", place: "Two centres in each province" },
] as const;

const REGISTER = { text: "lms.rwandaolympiadfoundation.org/competitions/register", href: "/competitions/register" };
const BOT = "CompetitionGradingBot";
const SUPPORT_WHATSAPP = "+250 780 850 611";

export const ROC_FAQ: FaqItem[] = [
  {
    id: "purpose",
    question: "What is the purpose of ROC 2027?",
    short: "Purpose of ROC 2027",
    blocks: [
      { kind: "p", parts: ["ROC identifies talented students who will receive further training in problem-solving. Outstanding students may be selected to represent Rwanda in regional and international Olympiads, including EAMO, PAMO, IMO, IPhO, IOI and others."] },
      { kind: "p", parts: ["The competition also helps students develop problem-solving skills that can improve their performance in national and international examinations."] },
    ],
  },
  {
    id: "eligibility",
    question: "Which students are eligible to participate?",
    short: "Who can take part",
    blocks: [
      { kind: "p", parts: ["ROC 2027 is open to students in three categories:"] },
      {
        kind: "table",
        head: ["Category", "Eligible students"],
        rows: [
          ["Primary (PROC)", "P4, P5 and P6"],
          ["Junior (JROC)", "S1, S2 and S3"],
          ["Senior (SROC)", "S4, S5, L3 and L4, including all TVET programmes and TTCs"],
        ],
      },
      { kind: "p", parts: ["Students from both boarding and day schools are eligible."] },
    ],
  },
  {
    id: "rounds",
    question: "How many rounds are there, and how are they organised?",
    short: "Number of rounds",
    blocks: [{ kind: "p", parts: ["Each category has three rounds. Students who perform well in a round qualify for the next one, based on their results."] }],
  },
  {
    id: "dates",
    question: "What are the competition dates and examination formats?",
    short: "Dates and formats",
    blocks: [
      { kind: "p", parts: ["All three categories (Primary, Junior and Senior) follow the same dates:"] },
      {
        kind: "table",
        head: ["Date", "Round", "Format", "Place"],
        rows: [
          ["15 January 2027", "Round 1", "Multiple-choice questions", "Schools"],
          ["12 February 2027", "Round 2", "Multiple-choice questions", "Schools"],
          ["14 May 2027", "Round 3", "Open-ended questions", "Two centres in each province"],
        ],
      },
    ],
  },
  {
    id: "register",
    question: "How does my school register for the competition?",
    short: "How to register",
    blocks: [{ kind: "p", parts: ["Every school wishing to participate registers through the Rwanda Olympiad Foundation LMS: ", REGISTER] }],
  },
  {
    id: "how-many",
    question: "How many students can a school register?",
    short: "How many students",
    blocks: [{ kind: "p", parts: ["There is no fixed limit: teachers register as many eligible students as they wish by giving the number of students. We encourage schools to give as many students as possible the opportunity to participate."] }],
  },
  {
    id: "round-1",
    question: "Round 1 takes place at school. How is the examination organised?",
    short: "Round 1 at school",
    blocks: [
      { kind: "p", parts: ["During registration, each school designates a teacher to organise and invigilate the examination. That teacher is responsible for:"] },
      {
        kind: "list",
        items: [
          ["organising the examination at the school;"],
          ["making sure students follow the examination instructions;"],
          ["collecting the students' answer sheets;"],
          [`submitting the answer sheets through the Telegram bot ${BOT}.`],
        ],
      },
      { kind: "p", parts: ["Teachers who need guidance on submitting answer sheets can watch this tutorial: ", { text: "How to submit answer sheets (YouTube)", href: "https://www.youtube.com/watch?v=FGxl0inSFE8&t=512s" }] },
    ],
  },
  {
    id: "bot",
    question: "Are there instructions on how to use the bot and how the answer sheets should look?",
    short: "Bot and answer-sheet instructions",
    blocks: [{ kind: "p", parts: ["Yes. This tutorial shows the required answer-sheet format and how to use the bot: ", { text: "Bot and answer-sheet tutorial (YouTube)", href: "https://www.youtube.com/watch?v=keymoaydpe0&t=2s" }] }],
  },
  {
    id: "support",
    question: "What support is available to participating schools and teachers?",
    short: "Support for schools and teachers",
    blocks: [
      {
        kind: "defs",
        items: [
          { term: "Schools", text: "Financial assistance towards the cost of printing the examination papers. It does not necessarily cover the full printing cost." },
          { term: "Teachers", text: "Communication expenses are reimbursed according to the number of students each teacher supports." },
          { term: "Round 3", text: "Transport assistance for the teachers involved in administering the examination." },
        ],
      },
    ],
  },
  {
    id: "reimbursements",
    question: "Last year, some schools and teachers did not receive their reimbursements. Why?",
    short: "Last year's reimbursements",
    blocks: [
      { kind: "p", parts: ["Some payments failed because of incorrect bank account information."] },
      { kind: "p", parts: ["To prevent this, teachers must carefully check their bank account details before submitting them. Accurate details are essential for payments to succeed."] },
    ],
  },
  {
    id: "registration-link",
    question: "I have not registered yet. Where can I find the registration link?",
    short: "Registration link",
    blocks: [{ kind: "p", parts: ["Schools register through the Rwanda Olympiad Foundation LMS: ", REGISTER] }],
  },
  {
    id: "bot-help",
    question: "Who can I contact about a technical problem with the bot?",
    short: "Help with the bot",
    blocks: [
      { kind: "p", parts: [`Contact the support team on WhatsApp for help with ${BOT}:`] },
      { kind: "contact", title: "Bot support (WhatsApp)", lines: [SUPPORT_WHATSAPP] },
    ],
  },
  {
    id: "contact",
    question: "Who can I contact with general questions about ROC 2027?",
    short: "General questions",
    blocks: [{ kind: "contact", title: "Theoneste Nsanzabarinda", lines: ["theoneste.sanzabarinda@aims.ac.rw", `WhatsApp: ${SUPPORT_WHATSAPP}`] }],
  },
  {
    id: "channels",
    question: "Which communication channels should participating teachers join?",
    short: "Channels for teachers",
    blocks: [
      { kind: "p", parts: ["All teachers assisting with ROC 2027 are encouraged to join the official channels for updates, instructions and announcements:"] },
      {
        kind: "list",
        items: [
          [{ text: "ROF WhatsApp channel", href: "https://whatsapp.com/channel/0029VbAYbFv6rsQwMcGl7g1s" }],
          [{ text: "Teachers' Telegram group", href: "https://t.me/+zjK4A3JMOhc5MTI8" }],
        ],
      },
    ],
  },
  {
    id: "submit",
    question: "After the examination, how do teachers submit the answer sheets?",
    short: "Submitting answer sheets",
    blocks: [{ kind: "p", parts: [`Submit all completed answer sheets through ${BOT} on Telegram, following the tutorials in questions 7 and 8.`] }],
  },
  {
    id: "names",
    question: "What is the difference between JRMC, RMC, ROC and POC?",
    short: "JRMC, RMC, ROC and POC",
    blocks: [{ kind: "p", parts: ["They are names the same competition has had over time. Its current name is the Rwanda Olympiad Competition (ROC)."] }],
  },
  {
    id: "physics-informatics",
    question: "What are the competition dates for the Physics and Informatics Olympiads?",
    short: "Physics and Informatics",
    blocks: [{ kind: "p", parts: ["The Rwanda Olympiad Foundation also runs Physics and Informatics Olympiad programmes. Their 2027 dates and registration procedures will be announced separately."] }],
  },
  {
    id: "resources",
    question: "Where can students find preparation resources?",
    short: "Preparation resources",
    blocks: [
      { kind: "p", parts: ["Preparation materials and past papers are on the Rwanda Olympiad Foundation LMS: ", { text: "lms.rwandaolympiadfoundation.org/competitions/resources", href: "/competitions/resources" }] },
      { kind: "p", parts: ["Teachers can use the platform to share resources with their students. Students with internet access during the holidays can check it for new resources at any time."] },
    ],
  },
  {
    id: "check",
    question: "How can I check whether my school is registered?",
    short: "Is my school registered?",
    blocks: [{ kind: "p", parts: ["Use this link: ", { text: "lms.rwandaolympiadfoundation.org/competitions/check", href: "/competitions/check" }] }],
  },
  {
    id: "nesa",
    question: "Do you work with NESA or MINEDUC?",
    short: "NESA and MINEDUC",
    blocks: [{ kind: "p", parts: ["Yes. The competition has NESA's permission; the permission letter is attached to the e-mail version of this Q&A."] }],
  },
  {
    id: "lms-support",
    question: "Where can I get technical support for the LMS?",
    short: "LMS technical support",
    blocks: [
      { kind: "p", parts: ["Support is available 24/7 through any of these channels:"] },
      {
        kind: "list",
        items: [
          ["Support page: ", { text: "lms.rwandaolympiadfoundation.org/support", href: "/support" }],
          ["E-mail: info@rwandaolympiadfoundation.org"],
          ["WhatsApp: ", { text: SUPPORT_WHATSAPP, href: "https://wa.me/250780850611" }],
        ],
      },
      { kind: "p", parts: ["For quick assistance, you can also contact Theoneste directly (question 13)."] },
    ],
  },
];
