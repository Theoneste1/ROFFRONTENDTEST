/**
 * "The Journey to the ROF December Camp 2026" (owner 2026-12-22): the owner's text, read as a book, one page at a time.
 * Pages are plain data so the reader stays simple and the wording stays exactly as written.
 */

export type JourneyBlock =
  | { p: string }
  | { strong: string }
  | { h: string }
  | { list: string[] }
  | { stat: string }
  | { callout: string }
  | { quote: string }
  | { glance: true }
  | { flow: true }
  /** The selected students of one camp (JOURNEY_CAMP_STUDENTS, written in the book). */
  | { roster: JourneySubject }
  /** More photos of the stage, side by side (owner 2026-12-22). */
  | { gallery: JourneyPhoto[] }
  /** One photo in the middle of the text (owner 2026-12-22: Round 1). */
  | { figure: JourneyPhoto }
  /** The ROF useful links (owner 2026-12-23): the camp list, the registered schools, registration, the resources. */
  /** The ROF useful links: all of them (true), or only the ones with these addresses. */
  | { links: true | readonly string[] }
  /** A letter's signature: the Rwanda Olympiad Foundation, no personal name (owner 2026-12-23). */
  | { signature: { org: string } };

export type JourneySubject = "Computing" | "Mathematics" | "Physics";

/** The order of the Olympiads in the book (owner 2026-12-23): Mathematics, then Physics, then Computing. */
export const JOURNEY_OLYMPIADS: readonly JourneySubject[] = ["Mathematics", "Physics", "Computing"];

/** One line of a camp's student list. */
export interface JourneyStudent { name: string; school: string | null; level: string | null }

/**
 * The students of one camp from the public camp list: every selected student once (a student invited twice to the same
 * camp is listed once), by name. The list says nothing about answers, forms or arrival.
 */
export function journeyRoster(students: readonly { studentName: string; subject: string; schoolName: string | null; gradeLevel: string | null }[], subject: JourneySubject): JourneyStudent[] {
  const seen = new Set<string>();
  const out: JourneyStudent[] = [];
  for (const s of students) {
    if (s.subject !== subject) continue;
    const key = s.studentName.trim().toLowerCase().replace(/\s+/g, " ");
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ name: s.studentName.trim(), school: s.schoolName, level: s.gradeLevel });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
}

export interface JourneyPage {
  /** The address of the page (#slug). */
  slug: string;
  /** Small line above the title ("Chapter 3 · Stage 1"). */
  /** "Chapter 3 · Stage 1"; empty for the Message to the Students, which reads as a letter (owner 2026-12-23). */
  kicker: string;
  title: string;
  /** A photo at the top of the page, in ROF blue (owner 2026-12-22): a file in public/home; none when the page has its photos in the text. */
  photo?: JourneyPhoto;
  blocks: JourneyBlock[];
}

export type JourneyPhoto =
  | "exam-hall" | "pamo-flags" | "pamo-stage" | "pamo-team" | "roc-classroom" | "roc-exam-hall" | "students-solving" | "teacher-explaining" | "teachers-workshop"
  | "round3-classroom" | "round3-hall" | "round3-dining-hall"
  | "summer-camp-group" | "summer-camp-group-2" | "summer-camp-computing" | "summer-camp-maths"
  | "december-camp-cover" | "december-camp-flag"
  | "round1-hall" | "round1-classroom" | "round1-long-hall" | "round2-classroom";

/** The caption written on each photo, in a band of ROF blue (owner 2026-12-22); also its alt text. */
export const JOURNEY_PHOTO_ALT: Readonly<Record<JourneyPhoto, string>> = {
  "exam-hall": "Competition day: students writing in an exam hall",
  "pamo-flags": "Representing Rwanda at an international Olympiad",
  "pamo-stage": "Teams from many countries at an international Olympiad",
  "pamo-team": "A Rwandan Olympiad team with their medals",
  "roc-classroom": "Students writing a competition round",
  "roc-exam-hall": "Concentration during a competition round",
  "students-solving": "Solving problems together at a training camp",
  "teacher-explaining": "A coach explaining a problem at a training camp",
  "teachers-workshop": "Coaches and teachers working together",
  "round3-classroom": "Round 3: students at one of the schools",
  "round3-hall": "Round 3: students in a lecture hall, ready to start",
  "round3-dining-hall": "Round 3: writing the competition in a large hall",
  "summer-camp-group": "Summer Camp: students in their camp T-shirts",
  "summer-camp-group-2": "Summer Camp: one big Olympiad family",
  "summer-camp-computing": "Summer Camp: a Computing session",
  "summer-camp-maths": "Summer Camp: a Mathematics session",
  "december-camp-cover": "ROF students holding the flag of Rwanda",
  "december-camp-flag": "Proudly Rwandan: ROF students with the flag",
  "round1-hall": "Round 1: students writing at one of the schools",
  "round1-classroom": "Round 1: concentrating on the paper",
  "round1-long-hall": "Round 1: another school, another exam hall",
  "round2-classroom": "Round 2: students writing with their invigilator",
};

export const JOURNEY_TITLE = "The Journey to the ROF December Camp 2026";
export const JOURNEY_SUBTITLE = "From 56,000+ Students to Rwanda's Next Generation of International Olympiad Representatives";
export const JOURNEY_TAGLINE = "Understanding the selection journey, celebrating student achievement, and preparing the next generation of Olympiad talent.";
export const JOURNEY_MOTTO = "Identifying Talent. Nurturing Excellence. Representing Rwanda.";

/** Round 1 → National Olympiad Teams (chapter 2). */
export const JOURNEY_STAGES: readonly { stage: string; students: string }[] = [
  { stage: "Round 1", students: "56,000+" },
  { stage: "Round 2", students: "13,000+" },
  { stage: "Round 3", students: "600" },
  { stage: "Summer Camp", students: "150" },
  { stage: "Invitation Selection Test (IST)", students: "200" },
  { stage: "December Camp", students: "Students selected from the IST" },
  { stage: "Team Selection Tests (TSTs)", students: "Selected December Camp students" },
  { stage: "National Olympiad Teams", students: "Final team selections" },
];

/** Summer Camp → National Olympiad Teams (chapter 6). */
export const JOURNEY_PROGRESSION: readonly { stage: string; focus: string; detail: string }[] = [
  { stage: "Summer Camp", focus: "All three disciplines", detail: "Mathematics + Physics + Computing. All 150 students receive training across the three disciplines." },
  { stage: "Invitation Selection Test (IST)", focus: "Mathematics + one additional discipline", detail: "Mathematics + Physics, or Mathematics + Computing. Approximately 200 students are considered for the assessment process, including Summer Camp participants and additional recommended students." },
  { stage: "December Camp", focus: "One specialized discipline", detail: "Mathematics, or Physics, or Computing. Each selected student focuses on one discipline and receives dedicated training." },
  { stage: "Team Selection Tests (TSTs)", focus: "Discipline-specific assessments", detail: "Students sit for the relevant Team Selection Test in their chosen Olympiad discipline." },
  { stage: "National Olympiad Teams", focus: "Selection to represent Rwanda", detail: "ROF selects students who will represent Rwanda in the respective international Olympiad competitions." },
];

export const JOURNEY_PAGES: readonly JourneyPage[] = [
  {
    slug: "introduction", kicker: "Chapter 1", title: "Introduction", photo: "pamo-flags",
    blocks: [
      { strong: "Every great achievement begins with a journey." },
      { p: "For the students selected to participate in the Rwanda Olympiad Foundation (ROF) December Camp 2026, that journey began alongside more than 56,000 students from across Rwanda." },
      { p: "The December Camp is not an ordinary academic gathering, nor is participation based simply on registration or interest. It is the result of a structured and competitive process through which ROF identifies, develops, trains, and selects talented students in Mathematics, Physics, and Computing." },
      { p: "From national Olympiad competitions to intensive training camps and additional selection assessments, students progressively demonstrate their abilities, dedication, problem-solving skills, and potential." },
      { p: "Thousands of students begin this journey, but only a select group progresses through the different stages." },
      { p: "As ROF announces the students selected for the December Camp, it is important for everyone to understand the journey behind their achievement: where they started, what they went through, where they are now, and what opportunities lie ahead." },
      { p: "This document explains the complete selection pathway, the academic progression at each stage, and what it means to earn a place at the ROF December Camp." },
    ],
  },
  {
    slug: "at-a-glance", kicker: "Chapter 2", title: "The ROF Olympiad Selection Journey at a Glance", photo: "exam-hall",
    blocks: [
      { p: "The ROF Olympiad programme follows a progressive selection pathway designed to identify promising students, strengthen their academic abilities, and prepare outstanding candidates for international Olympiad competitions." },
      { p: "The journey involves several stages:" },
      { glance: true },
      { p: "These figures illustrate the scale of the programme and the competitive nature of the selection process. Each stage serves a specific purpose, from identifying talent at the national level to preparing students for the opportunity to represent Rwanda internationally." },
      { callout: "An important distinction: the 200 students considered for the Invitation Selection Test included the 150 Summer Camp participants and a few additional students recommended for consideration. They were not 200 additional students on top of the Summer Camp participants." },
    ],
  },
  {
    slug: "round-1", kicker: "Chapter 3 · Stage 1", title: "Round 1 – Where the Journey Begins",
    blocks: [
      { stat: "56,000+ students participated" },
      { p: "The journey towards the ROF December Camp begins with Round 1 of the Olympiad competitions." },
      { p: "This stage brings together students from different schools and backgrounds across Rwanda, giving them an opportunity to participate in academic competitions and demonstrate their abilities." },
      { figure: "round1-hall" },
      { p: "With more than 56,000 students participating, Round 1 represents the broad foundation of ROF's national talent identification programme. For many students, this is their first experience with the Olympiad competition pathway." },
      { p: "It is where curiosity, mathematical reasoning, scientific thinking, and computational problem-solving begin to translate into competitive performance. At this stage, thousands of young learners get an opportunity to discover their potential and take their first steps towards more advanced academic challenges." },
      { gallery: ["round1-classroom", "round1-long-hall"] },
      { p: "For some, it is the beginning of a journey that may eventually lead to representing Rwanda on the international stage." },
      { strong: "The journey starts here, but only a portion of participants will progress to the next stage." },
    ],
  },
  {
    slug: "round-2", kicker: "Chapter 3 · Stage 2", title: "Round 2 – The First Major Progression", photo: "round2-classroom",
    blocks: [
      { stat: "13,000+ students participated" },
      { p: "Following Round 1, more than 13,000 students participated in Round 2." },
      { p: "This stage brings together students who have progressed through the initial competition and provides another opportunity to demonstrate their academic abilities." },
      { p: "The competition pathway becomes increasingly selective as students continue to demonstrate their potential." },
      { p: "For those who progress, reaching Round 2 represents an important achievement. They have already moved beyond the initial stage and are competing among a smaller group of students." },
      { strong: "It is another step towards more advanced Olympiad challenges." },
    ],
  },
  {
    slug: "round-3", kicker: "Chapter 3 · Stage 3", title: "Round 3 – Advancing Towards Excellence",
    blocks: [
      { stat: "600 students participated" },
      { p: "Round 3 brings together approximately 600 students who have progressed through the earlier competition stages." },
      { figure: "round3-hall" },
      { p: "At this point, students are part of a considerably smaller and more competitive group." },
      { p: "This stage provides another opportunity to evaluate their academic abilities and identify students who demonstrate strong potential for intensive Olympiad training." },
      { gallery: ["round3-classroom", "round3-dining-hall"] },
      { p: "Reaching Round 3 is itself a significant achievement. These students have progressed from a national competition involving more than 56,000 participants." },
      { strong: "For many, this is where their journey towards advanced Olympiad training becomes more tangible." },
    ],
  },
  {
    slug: "summer-camp", kicker: "Chapter 3 · Stage 4", title: "Summer Camp – Developing Broad Olympiad Skills", photo: "summer-camp-group",
    blocks: [
      { stat: "150 students attended" },
      { p: "Following the competition rounds, 150 selected students attended the ROF Summer Camp." },
      { p: "Unlike a specialized training programme, the Summer Camp provides students with exposure to all three Olympiad disciplines:" },
      { list: ["Mathematics", "Physics", "Computing"] },
      { gallery: ["summer-camp-computing", "summer-camp-maths"] },
      { p: "All participating students receive training in these three areas. This approach gives students an opportunity to explore different fields, develop a broader understanding of scientific and mathematical thinking, and strengthen their problem-solving abilities." },
      { h: "Why study all three disciplines?" },
      { p: "The Summer Camp is an important stage of academic development. By studying Mathematics, Physics, and Computing, students are exposed to different approaches to solving complex problems." },
      { p: "Mathematics develops logical reasoning, abstraction, and proof-based thinking. Physics introduces students to scientific principles, analytical reasoning, and the application of mathematical concepts to real-world phenomena. Computing develops algorithmic thinking, programming abilities, and computational problem-solving." },
      { p: "Exposure to all three disciplines helps students develop a strong academic foundation before progressing towards more focused Olympiad preparation." },
      { p: "The Summer Camp is therefore not only about identifying talented students. It is also about developing their abilities and preparing them for the next stage." },
      { callout: "Attending the Summer Camp does not automatically guarantee selection for the December Camp. Students must go through an additional selection process." },
    ],
  },
  {
    slug: "ist", kicker: "Chapter 4", title: "Invitation Selection Test (IST) – The Next Selection Stage", photo: "exam-hall",
    blocks: [
      { stat: "200 students considered for the selection process" },
      { p: "Following the Summer Camp, ROF conducts an additional selection process known as the Invitation Selection Test (IST). This stage brings together approximately 200 students, consisting of:" },
      { list: ["Students who participated in the ROF Summer Camp.", "A few additional students recommended for consideration based on their demonstrated potential."] },
      { p: "The IST introduces a more focused academic assessment structure. Unlike the Summer Camp, where all students study Mathematics, Physics, and Computing, students undertaking the IST are assessed in Mathematics + Physics or Mathematics + Computing." },
      { p: "Every student undertakes Mathematics alongside either Physics or Computing. This structure allows ROF to evaluate students' abilities in Mathematics and their respective second discipline." },
      { h: "Why is the IST important?" },
      { p: "The IST provides another opportunity to evaluate students before they progress to the December Camp. It helps ROF identify students who demonstrate strong potential in their respective Olympiad disciplines and who are ready for more specialized training." },
      { p: "It also marks a transition from broad academic exposure to a more focused Olympiad preparation pathway." },
      { p: "Students who attended the Summer Camp are not automatically guaranteed a place at December Camp. They must demonstrate their abilities through this additional assessment. Following the IST, the strongest candidates are selected to participate in the ROF December Camp." },
      { callout: "The December Camp invitation is therefore earned through another competitive stage, not simply through previous participation." },
    ],
  },
  {
    slug: "december-camp", kicker: "Chapter 5", title: "December Camp 2026 – From Broad Exposure to Specialization", photo: "students-solving",
    blocks: [
      { p: "The December Camp represents an important milestone in the ROF Olympiad development pathway. The students selected for this camp have progressed through several stages of competition, training, and assessment." },
      { p: "Their journey began in a national competition involving more than 56,000 participants. They continued through progressively more competitive stages, attended training opportunities, and demonstrated their abilities through additional selection assessments." },
      { p: "At this stage, the academic structure becomes more specialized. Unlike the Summer Camp, where all students study Mathematics, Physics, and Computing, each December Camp student will focus on only ONE Olympiad discipline." },
      { h: "Mathematics" },
      { p: "Students specializing in Mathematics will receive dedicated training in advanced mathematical concepts, mathematical reasoning, proof techniques, and challenging Olympiad problem-solving." },
      { h: "Physics" },
      { p: "Students specializing in Physics will strengthen their theoretical understanding, analytical thinking, and ability to apply physical principles to complex scientific problems." },
      { h: "Computing" },
      { p: "Students specializing in Computing will develop algorithmic thinking, programming skills, computational reasoning, and the ability to solve challenging computational problems." },
    ],
  },
  {
    slug: "specialization", kicker: "Chapter 5 · continued", title: "Why Specialize, and What Reaching December Camp Means", photo: "teacher-explaining",
    blocks: [
      { h: "Why does specialization begin at December Camp?" },
      { p: "The transition to one discipline allows students to focus their efforts and develop deeper knowledge in their chosen Olympiad field." },
      { p: "International Olympiad competitions require a high level of subject-specific preparation. Students need time to master advanced concepts, develop effective problem-solving strategies, and become familiar with the nature and expectations of their respective competitions." },
      { p: "The December Camp therefore provides an opportunity for more intensive and targeted academic preparation." },
      { h: "What does reaching December Camp mean?" },
      { p: "Being selected for the December Camp is a significant achievement. It means that a student has:" },
      { list: [
        "Participated in a competitive national Olympiad programme.",
        "Progressed through several competition and selection stages.",
        "Demonstrated strong academic ability and Olympiad potential.",
        "Participated in or qualified through the relevant training and assessment pathway.",
        "Earned an opportunity to receive advanced, specialized training.",
        "Reached another important stage towards potential national team selection.",
      ] },
      { callout: "December Camp selection is not the same as national team selection. The students still have another important stage ahead: the Team Selection Tests." },
    ],
  },
  /* The students by Olympiad (owner 2026-12-23): their own chapter, Mathematics, then Physics, then Computing. */
  {
    slug: "students", kicker: "Chapter 6", title: "The December Camp 2026 Students by Olympiad",
    blocks: [
      { p: "The students selected for the ROF December Camp 2026 are listed here within their respective Olympiad. Each of them has come a long way to earn this place." },
      { list: JOURNEY_OLYMPIADS.map((s) => `${s} Olympiad`) },
      { p: "Turn the page to see the students of each Olympiad, or open the December 2026 Camp List on the website." },
    ],
  },
  ...JOURNEY_OLYMPIADS.map((subject): JourneyPage => ({
    slug: `students-${subject.toLowerCase()}`, kicker: "Chapter 6", title: `${subject} Olympiad: the December Camp 2026 Students`,
    photo: subject === "Computing" ? "students-solving" : subject === "Mathematics" ? "roc-classroom" : "teacher-explaining",
    blocks: [
      { p: `These are the students selected for the ${subject} camp of the ROF December Camp 2026. Each of them has come a long way to earn this place — congratulations!` },
      { roster: subject },
    ],
  })),
  {
    slug: "progression", kicker: "Chapter 7", title: "Understanding the Academic Progression", photo: "pamo-stage",
    blocks: [
      { p: "One of the most important aspects of the ROF selection pathway is the progressive approach to academic training and specialization. As students advance through the programme, their learning moves from exposure to all three Olympiad disciplines towards focused preparation in one specific discipline." },
      { flow: true },
      { p: "This progression demonstrates how ROF moves students from broad academic exposure to focused specialization and ultimately towards international competition." },
    ],
  },
  {
    slug: "after-december-camp", kicker: "Chapter 8", title: "What Comes After December Camp?", photo: "pamo-team",
    blocks: [
      { p: "Reaching December Camp is a major achievement, but it is not the final destination. The journey continues towards the selection of Rwanda's national Olympiad teams." },
      { h: "Team Selection Tests (TSTs)" },
      { p: "Following the December Camp, ROF will conduct the Team Selection Tests. Students will sit for discipline-specific tests according to their respective Olympiad fields:" },
      { list: ["Mathematics Team Selection Test.", "Physics Team Selection Test.", "Computing Team Selection Test."] },
      { p: "The TSTs are designed to assess students' subject knowledge, problem-solving abilities, technical skills, and readiness for international Olympiad competitions. Students will compete within their respective disciplines for an opportunity to progress to the national teams." },
      { callout: "Being selected for December Camp does not automatically guarantee a place on a national team. Students must continue demonstrating their abilities through these further assessments." },
      { h: "Selecting Rwanda's National Olympiad Teams" },
      { p: "Following the Team Selection Tests, the Rwanda Olympiad Foundation will select students who will represent Rwanda in the respective international Olympiad competitions, forming Rwanda's national teams in Mathematics, Physics, and Computing." },
      { p: "This is one of the most significant milestones in the entire journey. Representing Rwanda at an international Olympiad is an honour and a responsibility. These students will compete with talented young people from other countries, demonstrate their knowledge and abilities, and represent their schools and country on the international academic stage." },
      { p: "Their participation will also contribute to Rwanda's continued development and visibility in international academic competitions. The journey from Round 1 to international representation therefore reflects a long-term commitment to identifying and nurturing academic talent." },
    ],
  },
  {
    slug: "why-it-matters", kicker: "Chapter 9", title: "Why This Selection Process Matters", photo: "pamo-stage",
    blocks: [
      { p: "The ROF selection pathway is designed to ensure that opportunities to represent Rwanda internationally are earned through demonstrated ability, commitment, and performance." },
      { p: "It is not simply about selecting students who perform well in a single competition. It is about identifying promising students, giving them opportunities to develop, evaluating their progress, and preparing those who demonstrate the potential to compete at the highest levels." },
      { p: "The process reflects ROF's commitment to several important objectives:" },
      { h: "Identifying talent across Rwanda" },
      { p: "Providing students from different schools and backgrounds with opportunities to participate in national Olympiad competitions." },
      { h: "Promoting academic excellence" },
      { p: "Encouraging high standards in Mathematics, Physics, and Computing." },
      { h: "Developing problem-solving abilities" },
      { p: "Equipping students with analytical thinking, creativity, logical reasoning, and advanced problem-solving skills." },
      { h: "Providing structured training opportunities" },
      { p: "Supporting students through progressive training and assessment stages." },
      { h: "Building strong national teams" },
      { p: "Identifying and preparing students who can represent Rwanda in international Olympiad competitions." },
      { h: "Investing in Rwanda's future" },
      { p: "Developing young people who may become future scientists, mathematicians, engineers, computer scientists, researchers, and innovators." },
    ],
  },
  {
    slug: "what-it-means", kicker: "Chapter 10", title: "What This Achievement Means to Students, Parents, and Schools", photo: "teachers-workshop",
    blocks: [
      { p: "The selection of students for December Camp is an achievement that deserves recognition beyond the individual students." },
      { h: "For students" },
      { p: "It is a moment to appreciate how far they have come. They started alongside thousands of students across Rwanda and progressed through several stages to earn their place at this camp. It is also an opportunity to challenge themselves further, deepen their knowledge, and prepare for future opportunities." },
      { h: "For parents and guardians" },
      { p: "It is a moment of pride and an opportunity to continue supporting their children's academic development. The journey requires commitment, practice, determination, and encouragement." },
      { h: "For schools and teachers" },
      { p: "It demonstrates the importance of nurturing academic talent and encouraging students to participate in challenging academic programmes. The achievements of these students also reflect the value of creating learning environments that support curiosity, critical thinking, and academic excellence." },
      { h: "For partners and stakeholders" },
      { p: "The selection pathway demonstrates the importance of sustained investment in young talent. Supporting Olympiad programmes means contributing to the development of a generation of young people equipped with the knowledge and skills needed to contribute to Rwanda's future." },
    ],
  },
  {
    slug: "message-to-students", kicker: "", title: "A Message to the Students Selected for December Camp",
    blocks: [
      { strong: "To all the students selected for the ROF December Camp 2026:" },
      { p: "Take a moment to appreciate how far you have come. Your journey started alongside more than 56,000 students who participated in Round 1." },
      { strong: "You are part of the top 0.14% of those students: only about 80 of more than 56,000 made it all the way to December Camp." },
      { p: "You progressed through different competition stages, training opportunities, and additional selection assessments to earn your place at this camp. You have every reason to be proud of this achievement." },
      { p: "However, remember that this is not the end of the journey. The December Camp is another opportunity to learn, challenge yourself, improve, and prepare for the next stage." },
      { p: "You are now entering a more specialized phase of your Olympiad journey. Make the most of every training session. Learn from your coaches and fellow students. Be curious, ask questions, work hard, and support one another." },
      { p: "The road ahead will require commitment, discipline, and determination. After December Camp, you will have another opportunity to demonstrate your abilities through the Team Selection Tests. For some of you, this journey may eventually lead to the opportunity to represent Rwanda at an international Olympiad." },
      { quote: "Remember where you started. Appreciate where you are. Prepare for where you are going." },
      { strong: "Congratulations, and welcome to the ROF December Camp 2026!" },
      { signature: { org: "Rwanda Olympiad Foundation" } },
    ],
  },
  /* Owner 2026-12-23: a letter to the coaches, thanking them for the resources, the trainings, the marking and the selection. */
  {
    slug: "message-to-coaches", kicker: "", title: "A Message to the Coaches",
    blocks: [
      { strong: "To all the coaches of the Rwanda Olympiad Foundation:" },
      { p: "Behind every student selected for the December Camp 2026 stands the work of dedicated coaches. On behalf of the Rwanda Olympiad Foundation, thank you." },
      { p: "Thank you for preparing the resources: the training materials, problem sets and past papers that our students learn from, in every round and at every camp." },
      { p: "Thank you for the trainings: the sessions at the Summer Camp and the December Camp, and every hour spent explaining, challenging and guiding the students until a difficult idea became clear." },
      { p: "Thank you for marking the students' papers. Careful, fair and patient marking is what makes every result trustworthy, and it often took long hours, late evenings and weekends." },
      { p: "Thank you for selecting the students. Deciding who moves forward is never easy, and you did it with fairness, care and attention to each student's potential." },
      { p: "Your knowledge, your time and your belief in these young people are what turn talent into excellence. Many of the students at this camp will remember a coach who explained a problem one more time, or who encouraged them not to give up." },
      { strong: "Thank you for everything you do for Rwanda's young talent. We look forward to working with you at the December Camp and beyond." },
      { signature: { org: "Rwanda Olympiad Foundation" } },
    ],
  },
  /* Owner 2026-12-23: a letter to the students who were not selected: this is not the end; Round 1 of 2027. */
  {
    slug: "message-to-students-not-selected", kicker: "", title: "A Message to the Students Who Were Not Selected",
    blocks: [
      { strong: "To every student who took part but was not selected for the December Camp 2026:" },
      { p: "This is not the end of your journey. Reaching any stage of the Rwanda Olympiad competitions is already an achievement, and everything you have learned stays with you." },
      { p: "Many Olympiad students were not selected the first time they tried. What made the difference was that they kept learning, kept practising and came back stronger." },
      { strong: "Your next opportunity is close: Round 1 of the Rwanda Olympiad Competitions 2027 takes place on 15 January 2027." },
      { p: "The competition is open to all primary and secondary schools in Rwanda, and to all students in Rwanda. So far, over 1,142 schools and 219,497 students have registered for the Competitions 2027." },
      { p: "Check whether your school is registered. If it has not registered yet, there is still time: ask your school to register before the deadline, 05 January 2027." },
      { links: ["/competitions/check", "/competitions/register"] },
      { p: "Keep practising with the competition resources, ask your teachers and coaches for help, and believe in yourself." },
      { quote: "This is not the end. It is the beginning of your next attempt." },
      { signature: { org: "Rwanda Olympiad Foundation" } },
    ],
  },
  {
    slug: "bigger-picture", kicker: "Chapter 11", title: "The Bigger Picture: Building Rwanda's Next Generation of Olympiad Talent", photo: "pamo-flags",
    blocks: [
      { p: "The ROF Olympiad programme is about more than selecting students for international competitions. It is about creating opportunities for young people across Rwanda to discover their abilities, develop their intellectual potential, and pursue academic excellence." },
      { p: "Through Mathematics, Physics, and Computing, students develop valuable skills such as:" },
      { list: [
        "Critical and analytical thinking.",
        "Logical reasoning.",
        "Creativity and innovation.",
        "Independent problem-solving.",
        "Persistence when facing difficult challenges.",
        "Confidence in tackling complex academic problems.",
        "Collaboration and intellectual curiosity.",
      ] },
      { p: "These skills extend beyond Olympiad competitions and contribute to the development of future scientists, mathematicians, engineers, computer scientists, researchers, and innovators." },
      { p: "By creating a structured pathway from national participation to international competition, ROF continues to invest in Rwanda's future generation of scientific and technological talent. The ambition is not only to prepare students for competitions but also to inspire them to pursue excellence and make meaningful contributions to society." },
    ],
  },
  {
    slug: "conclusion", kicker: "Chapter 12", title: "Conclusion", photo: "december-camp-flag",
    blocks: [
      { p: "The journey to the ROF December Camp is a demonstration of what can be achieved through structured competition, talent identification, training, and continuous assessment." },
      { p: "From more than 56,000 students in Round 1 to the students selected for the December Camp, each stage has played an important role in identifying and developing promising young talents." },
      { p: "Students have progressed from national competition to broad academic training, from broad exposure to more focused assessment, and finally to specialized Olympiad preparation. The journey will continue through the Team Selection Tests and ultimately the selection of students who will represent Rwanda at international Olympiad competitions." },
      { strong: "Every stage matters. Every opportunity to learn matters. Every achievement represents progress." },
      { p: "As the selected students prepare for December Camp, the Rwanda Olympiad Foundation celebrates not only those who have reached this stage but also the thousands of students who have participated in the programme." },
      { p: "The ambition is clear: to identify, nurture, and develop exceptional young talent and provide them with opportunities to excel on the international stage." },
      { quote: "From national participation to international representation, the journey continues." },
    ],
  },
  {
    slug: "about-rof", kicker: "About", title: "About the Rwanda Olympiad Foundation", photo: "teachers-workshop",
    blocks: [
      { p: "The Rwanda Olympiad Foundation is committed to identifying, nurturing, and developing talented students in Mathematics, Physics, and Computing." },
      { p: "Through Olympiad competitions, training programmes, and structured selection processes, ROF provides students with opportunities to develop their academic abilities and progress towards representing Rwanda in international Olympiad competitions." },
      { quote: "Identifying Talent. Nurturing Excellence. Representing Rwanda." },
      { h: "Publication information" },
      { list: [
        "Title: The Journey to the ROF December Camp 2026",
        "Organization: Rwanda Olympiad Foundation",
        "Academic disciplines: Mathematics, Physics, and Computing",
        "Purpose: To explain the student selection pathway, celebrate the achievements of students selected for December Camp, and provide context for the journey towards international Olympiad representation.",
      ] },
    ],
  },
  {
    slug: "useful-links", kicker: "More", title: "Useful Links and Information",
    blocks: [
      { p: "Everything you need about the December Camp and the Rwanda Olympiad Competitions, in one place." },
      { h: "Useful links" },
      { links: true },
      { h: "Questions about the camp?" },
      { list: [
        "Contact Theoneste on WhatsApp: +250 780 850 611",
        "Website: lms.rwandaolympiadfoundation.org",
      ] },
      { p: "Students already selected can open their invitation, confirm their attendance and upload the parental consent form by signing in to ROF LMS." },
    ],
  },
];

/**
 * Where a page's photo goes (owner 2026-12-22: "in the middle, not at the top or the end"): the block index it is
 * shown before — about halfway, never first or last, never right after a heading or a figure, never next to another photo.
 */
export function journeyPhotoSlot(blocks: readonly JourneyBlock[]): number {
  const n = blocks.length;
  if (n < 2) return n;
  const isPhoto = (b: JourneyBlock | undefined) => !!b && ("gallery" in b || "figure" in b);
  const ok = (k: number) => {
    const prev = blocks[k - 1];
    return !!prev && !("h" in prev) && !("stat" in prev) && !isPhoto(prev) && !isPhoto(blocks[k]);
  };
  const mid = Math.max(1, Math.floor(n / 2));
  for (let k = mid; k < n; k++) if (ok(k)) return k;
  for (let k = mid - 1; k >= 1; k--) if (ok(k)) return k;
  return mid;
}

/** Page 0 is the cover, page 1 the contents, then the chapters. */
export const JOURNEY_PAGE_COUNT = JOURNEY_PAGES.length + 2;

/** "#round-1" → its page number (cover 0, contents 1); unknown → 0. */
export function journeyPageFromHash(hash: string): number {
  const slug = hash.replace(/^#/, "");
  if (slug === "contents") return 1;
  const i = JOURNEY_PAGES.findIndex((p) => p.slug === slug);
  return i < 0 ? 0 : i + 2;
}

/** The page's address: "" for the cover, "#contents", "#round-1"… */
export function journeyHashOf(page: number): string {
  if (page <= 0) return "";
  if (page === 1) return "#contents";
  return `#${JOURNEY_PAGES[page - 2]?.slug ?? ""}`;
}

export const JOURNEY_HREF = "/competitions/camp/journey-2026";

/** The public site, for the links printed in the PDF. */
export const JOURNEY_SITE = "https://lms.rwandaolympiadfoundation.org";

/** Useful links in the book (owner 2026-12-23). */
export const JOURNEY_LINKS: readonly { label: string; href: string }[] = [
  { label: "The December 2026 Camp List", href: "/competitions/camp/december-2026" },
  { label: "Rwanda Olympiad Competitions 2027: Registered Schools", href: "/competitions/check" },
  { label: "Register your school for the Competitions 2027", href: "/competitions/register" },
  { label: "Competition resources: Primary School", href: "/competitions/resources/primary" },
  { label: "Competition resources: Juniors", href: "/competitions/resources/juniors" },
  { label: "Competition resources: Seniors", href: "/competitions/resources/seniors" },
];

/** Lists show at most this many rows at a time, with Previous / Next (owner 2026-12-23). */
export const LIST_PAGE_SIZE = 15; // the same as lib/list-page-size.ts (checked by a test)

/**
 * The students selected for the ROF December Camp 2026, written in the book (owner 2026-12-23: "write the list of the
 * students in this book"), so the website and the PDF always show the same list without loading anything. Taken from
 * the December 2026 Camp List on 2026-12-23: each student once per Olympiad (archived duplicate accounts left out).
 */
export const JOURNEY_CAMP_STUDENTS: readonly { studentName: string; subject: JourneySubject; schoolName: string | null; gradeLevel: string | null }[] = [
  // Mathematics: 41 students
  { studentName: "ABIJURU Brise Guannaelle", subject: "Mathematics", schoolName: "COLLEGE SAINT ANDRE", gradeLevel: "S3" },
  { studentName: "Agakiza Eden", subject: "Mathematics", schoolName: "African Olympiad Academy", gradeLevel: "S4" },
  { studentName: "Aimee Dasia", subject: "Mathematics", schoolName: "NTARE LOUISENLUND", gradeLevel: "S3" },
  { studentName: "Alessia Curie", subject: "Mathematics", schoolName: "Rwanda Coding Academy", gradeLevel: "S4" },
  { studentName: "Ally Niyonkuru", subject: "Mathematics", schoolName: "African Olympiad Academy", gradeLevel: "S4" },
  { studentName: "Anne Belinda Geno", subject: "Mathematics", schoolName: "GS SAINT ALOYS", gradeLevel: "S4" },
  { studentName: "ARAKAZA LEO VICTOR", subject: "Mathematics", schoolName: "NTARE LOUISENLUND", gradeLevel: "S2" },
  { studentName: "ASHIMWE KEZA Gerardine", subject: "Mathematics", schoolName: "NTARE LOUISENLUND", gradeLevel: "S2" },
  { studentName: "Baruch Rugero", subject: "Mathematics", schoolName: "African Olympiad Academy", gradeLevel: "S5" },
  { studentName: "Belise Isimbi", subject: "Mathematics", schoolName: "Hope Haven Christian School of Kigali", gradeLevel: "S5" },
  { studentName: "Bertin MUHIRWA", subject: "Mathematics", schoolName: "ECOLE DES SCIENCES BYIMANA", gradeLevel: "S6" },
  { studentName: "Blaise Ishimwe", subject: "Mathematics", schoolName: "ES MARIE ADELAIDE", gradeLevel: "S2" },
  { studentName: "Bliss BATONI HURU", subject: "Mathematics", schoolName: "Hope Haven Christian School of Kigali", gradeLevel: "S3" },
  { studentName: "Celine Niyogushimwa", subject: "Mathematics", schoolName: "ESSF SHANGI", gradeLevel: "S4" },
  { studentName: "Deborah ABIJURU", subject: "Mathematics", schoolName: "G.S.O BUTARE", gradeLevel: "S2" },
  { studentName: "Flora Elyse INEZA", subject: "Mathematics", schoolName: "African Olympiad Academy", gradeLevel: "S5" },
  { studentName: "Happy Regis Nambajimana", subject: "Mathematics", schoolName: "COLLEGE SAINT ANDRE", gradeLevel: "S3" },
  { studentName: "Henry MIGAMBI", subject: "Mathematics", schoolName: "COLLEGE SAINT ANDRE", gradeLevel: "S5" },
  { studentName: "Hertier Uzabakiriho nzamukunda", subject: "Mathematics", schoolName: "Hope Haven Christian School of Kigali", gradeLevel: "S5" },
  { studentName: "Herve UWAYEZU MUGABO", subject: "Mathematics", schoolName: "African Olympiad Academy", gradeLevel: "S5" },
  { studentName: "IGIRIJAMBO CYIZA Bienaimée", subject: "Mathematics", schoolName: "LYCEE NOTRE- DAME DE CITEAUX", gradeLevel: "S2" },
  { studentName: "Imelda Ikuzwe", subject: "Mathematics", schoolName: "African Olympiad Academy", gradeLevel: "S5" },
  { studentName: "IRADUKIZA John Kenzi", subject: "Mathematics", schoolName: "Hope Haven Christian School of Kigali", gradeLevel: "S5" },
  { studentName: "Iradukunda Gad", subject: "Mathematics", schoolName: "ECOLE DES SCIENCES DE GISENYI", gradeLevel: "S3" },
  { studentName: "Irakoze Kenza", subject: "Mathematics", schoolName: "NTARE LOUISENLUND", gradeLevel: "S2" },
  { studentName: "ISIMBI SHEMA Igraine", subject: "Mathematics", schoolName: "African Olympiad Academy", gradeLevel: "S4" },
  { studentName: "Isubirizigihe Amos", subject: "Mathematics", schoolName: "Petit Seminaire Rwesero", gradeLevel: "S4" },
  { studentName: "Jean D'Amour NDAYISHIMIYE", subject: "Mathematics", schoolName: "Hope Haven Christian School of Kigali", gradeLevel: "S5" },
  { studentName: "Jean de Dieu Hategekimana", subject: "Mathematics", schoolName: "Rwanda Coding Academy", gradeLevel: "S4" },
  { studentName: "Julius NGANJI NKINDI", subject: "Mathematics", schoolName: "ES RUTOBWE", gradeLevel: "S3" },
  { studentName: "KIREZI REMEZO Benitha", subject: "Mathematics", schoolName: "MARANYUNDO GIRLS SCHOOL", gradeLevel: "S3" },
  { studentName: "Lucas Gianni Karekezi", subject: "Mathematics", schoolName: "COLLEGE SAINT ANDRE", gradeLevel: "S3" },
  { studentName: "Munezero Olivier", subject: "Mathematics", schoolName: "Rwanda Coding Academy", gradeLevel: "S4" },
  { studentName: "Noella Ishimwe", subject: "Mathematics", schoolName: "ES MARIE ADELAIDE", gradeLevel: "S2" },
  { studentName: "Paulson ISHIMWE MANENE", subject: "Mathematics", schoolName: "NTARE LOUISENLUND", gradeLevel: "S2" },
  { studentName: "Peace Urayeneza Akariza", subject: "Mathematics", schoolName: "GASHORA GIRLS ACADEMY OF SCIENCE AND TECHNOLOGY", gradeLevel: "S4" },
  { studentName: "Rachel Iradukunda", subject: "Mathematics", schoolName: "New Explorers Girls Academy(NEGA) former ESPGA GASHORA", gradeLevel: "S3" },
  { studentName: "Sandra Sandrass", subject: "Mathematics", schoolName: "Mere Agathe", gradeLevel: "S4" },
  { studentName: "Serge RWEMA", subject: "Mathematics", schoolName: "G.S.O BUTARE", gradeLevel: "S4" },
  { studentName: "Sonia Keza", subject: "Mathematics", schoolName: "African Olympiad Academy", gradeLevel: "S5" },
  { studentName: "TUYISENGE Prince", subject: "Mathematics", schoolName: "African Olympiad Academy", gradeLevel: "S5" },
  // Physics: 18 students
  { studentName: "ABIJURU Brise Guannaelle", subject: "Physics", schoolName: "COLLEGE SAINT ANDRE", gradeLevel: "S3" },
  { studentName: "Ally Niyonkuru", subject: "Physics", schoolName: "African Olympiad Academy", gradeLevel: "S4" },
  { studentName: "Annaelle SHEJA", subject: "Physics", schoolName: "INYANGE GIRLS SCHOOL", gradeLevel: "S3" },
  { studentName: "Belise Isimbi", subject: "Physics", schoolName: "Hope Haven Christian School of Kigali", gradeLevel: "S5" },
  { studentName: "Bernice Sheilla NSHIMYUMUREMYI INEZA", subject: "Physics", schoolName: "Lycee De Kigali", gradeLevel: "S3" },
  { studentName: "Bliss BATONI HURU", subject: "Physics", schoolName: "Hope Haven Christian School of Kigali", gradeLevel: "S3" },
  { studentName: "Happy Regis Nambajimana", subject: "Physics", schoolName: "COLLEGE SAINT ANDRE", gradeLevel: "S3" },
  { studentName: "Julius NGANJI NKINDI", subject: "Physics", schoolName: "ES RUTOBWE", gradeLevel: "S3" },
  { studentName: "Juni Mumo", subject: "Physics", schoolName: "African Olympiad Academy", gradeLevel: "S4" },
  { studentName: "KIREZI REMEZO Benitha", subject: "Physics", schoolName: "MARANYUNDO GIRLS SCHOOL", gradeLevel: "S3" },
  { studentName: "mugisha Gabriel beniz", subject: "Physics", schoolName: "G.S.MATER DEI", gradeLevel: "S2" },
  { studentName: "MUHIRE Arnold Kelly", subject: "Physics", schoolName: "Hope Haven Christian School of Kigali", gradeLevel: "S3" },
  { studentName: "MUSONGA ISIMBI OLLA", subject: "Physics", schoolName: "GASHORA GIRLS ACADEMY OF SCIENCE AND TECHNOLOGY", gradeLevel: "S4" },
  { studentName: "Rebecca Niyigena", subject: "Physics", schoolName: "ECOLE DES SCIENCES DE MUSANZE", gradeLevel: "S3" },
  { studentName: "Roland Ndjamba", subject: "Physics", schoolName: "African Olympiad Academy", gradeLevel: "S5" },
  { studentName: "Rugamba Ganza Prince", subject: "Physics", schoolName: "GS JANJA", gradeLevel: "S4" },
  { studentName: "Tresor Henock IZERE", subject: "Physics", schoolName: "Hope Haven Christian School of Kigali", gradeLevel: "S5" },
  { studentName: "TUYIZERE ALexis", subject: "Physics", schoolName: "NTARE LOUISENLUND", gradeLevel: "S3" },
  // Computing: 32 students
  { studentName: "Agakiza Eden", subject: "Computing", schoolName: "African Olympiad Academy", gradeLevel: "S4" },
  { studentName: "Alessia Curie", subject: "Computing", schoolName: "Rwanda Coding Academy", gradeLevel: "S4" },
  { studentName: "Amie Nikita Itetero", subject: "Computing", schoolName: "MARANYUNDO GIRLS SCHOOL", gradeLevel: "S5" },
  { studentName: "Anitha KANYANA", subject: "Computing", schoolName: "Hope Haven Christian School of Kigali", gradeLevel: "S5" },
  { studentName: "Anody PRINCE KEVIN", subject: "Computing", schoolName: "Rwanda Coding Academy", gradeLevel: "S4" },
  { studentName: "Bonheur HIRWA UWITONZE", subject: "Computing", schoolName: "Rwanda Coding Academy", gradeLevel: "S4" },
  { studentName: "Dylan NZIZA BAHIZI", subject: "Computing", schoolName: "Hope Haven Christian School of Kigali", gradeLevel: "S5" },
  { studentName: "Eloi IRAKOZE CYIZERE", subject: "Computing", schoolName: "ECOLE DES SCIENCES BYIMANA", gradeLevel: "S6" },
  { studentName: "Esther Apendi", subject: "Computing", schoolName: "African Olympiad Academy", gradeLevel: "S5" },
  { studentName: "Ethan Mutyaba", subject: "Computing", schoolName: "African Olympiad Academy", gradeLevel: "S5" },
  { studentName: "Gloria IGIRANEZA", subject: "Computing", schoolName: "ECOLE DES SCIENCES BYIMANA", gradeLevel: "S4" },
  { studentName: "Goretti Mukamana", subject: "Computing", schoolName: "NTARE LOUISENLUND", gradeLevel: "S3" },
  { studentName: "HABIMANA Prince Ferdinand", subject: "Computing", schoolName: "ECOLE DES SCIENCES BYIMANA", gradeLevel: "S6" },
  { studentName: "Happy David", subject: "Computing", schoolName: "Rwanda Coding Academy", gradeLevel: "S6" },
  { studentName: "Hasset Jimma", subject: "Computing", schoolName: "African Olympiad Academy", gradeLevel: "S4" },
  { studentName: "HIRWA NKINDI Paula", subject: "Computing", schoolName: "LYCEE NOTRE- DAME DE CITEAUX", gradeLevel: "S3" },
  { studentName: "IGIRIJAMBO CYIZA Bienaimée", subject: "Computing", schoolName: "LYCEE NOTRE- DAME DE CITEAUX", gradeLevel: "S2" },
  { studentName: "IHUMURE Vainqueur Jesue", subject: "Computing", schoolName: "COLLEGE SAINT ANDRE", gradeLevel: "S5" },
  { studentName: "Imelda Ikuzwe", subject: "Computing", schoolName: "African Olympiad Academy", gradeLevel: "S5" },
  { studentName: "ITANGISHAKA Chance", subject: "Computing", schoolName: "Rwanda Coding Academy", gradeLevel: "S4" },
  { studentName: "Jayden Osago", subject: "Computing", schoolName: "African Olympiad Academy", gradeLevel: "S5" },
  { studentName: "Jean de Dieu Hategekimana", subject: "Computing", schoolName: "Rwanda Coding Academy", gradeLevel: "S4" },
  { studentName: "Joyce Sulumo", subject: "Computing", schoolName: "African Olympiad Academy", gradeLevel: "S5" },
  { studentName: "Kethia IGIHOZO NIYO", subject: "Computing", schoolName: "NTARE LOUISENLUND", gradeLevel: "S3" },
  { studentName: "Mugisha Cedrick", subject: "Computing", schoolName: "ECOLE DES SCIENCES BYIMANA", gradeLevel: "S4" },
  { studentName: "MUNEZA Jules", subject: "Computing", schoolName: "Rwanda Coding Academy", gradeLevel: "S5" },
  { studentName: "NIYOTWIRINGIYE Elysee", subject: "Computing", schoolName: "G.S STE BERNADETTE SAVE", gradeLevel: "S4" },
  { studentName: "NTWARI RUGWIRO Morgan", subject: "Computing", schoolName: "ECOLE DES SCIENCES BYIMANA", gradeLevel: "S5" },
  { studentName: "Sam Remy Nishimwe", subject: "Computing", schoolName: "Hope Haven Christian School of Kigali", gradeLevel: "S6" },
  { studentName: "Smith NTWARI Odrick", subject: "Computing", schoolName: "ECOLE DES SCIENCES BYIMANA", gradeLevel: "S6" },
  { studentName: "TUYISENGE GRACE", subject: "Computing", schoolName: "ECOLE DES SCIENCES BYIMANA", gradeLevel: "S4" },
  { studentName: "UMUNEZERO Aimee Ketia", subject: "Computing", schoolName: "FAWE GIRLS SCHOOL", gradeLevel: "S3" },
];
