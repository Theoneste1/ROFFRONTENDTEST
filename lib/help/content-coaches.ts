/** Help for Coaches and Head Coaches (Coach and Head Coach user guides, 2026-11-25, and the marking redesign of 2026-11-26). */
import type { HelpTopic, RoleGuide } from "./types";
import { communicationGroups, discussion, forgotPassword, notifications, openWebsite, otherProfile, phoneMenu, profile, settings, signIn, userGuide, markingGuide } from "./content-shared";

const coachDashboard: HelpTopic = {
  id: "coach-dashboard", paths: ["/mentor/dashboard"], title: "Dashboard",
  summary: "What is happening in your courses: work to review, assignments and your marking.",
  steps: ["Open what needs you first from its box.", "Use the menu on the left for everything else."],
  tips: ["A menu item appears only when you hold its permission. If one disappears, your Head Coach or an Administrator changed your access."],
};

const courses: HelpTopic = {
  id: "coach-courses", paths: ["/mentor/courses"], title: "Courses",
  summary: "The courses and divisions you were given access to, with their resources.",
  steps: [
    "Choose the course and the division.",
    "Open the tab Books, Past Papers or Notes & Materials.",
    "To add a resource, click Upload a Book, Upload Past Paper or Upload Material; fill in the Title, type and files.",
    "Tick Publish now if students should see it at once, then click Upload.",
  ],
  tips: ["Each resource has a menu to download, edit, publish or unpublish, and archive it.", "No course here? Ask your Head Coach for course access."],
};

const assignments: HelpTopic = {
  id: "coach-assignments", paths: ["/mentor/assignments"], title: "Assignments",
  summary: "Practice work for your students: create it, send it for approval and follow it.",
  steps: [
    "Click Create Assignment.",
    "Fill in the title, a short description and the instructions, then click Next.",
    "Add the problem sheet or other files if you have them.",
    "Set the course, division, deadline and maximum score.",
    "Check the summary, then Save as draft or Submit for approval.",
  ],
  tips: ["An Administrator approves and publishes it; students are then notified.", "Open an assignment card for its details, history and Review Submissions."],
};

const reviews: HelpTopic = {
  id: "coach-reviews", paths: ["/mentor/reviews", "/mentor/assignments/*/assignmentReview"], title: "Reviews",
  summary: "Students' assignment work waiting for your mark and feedback.",
  steps: [
    "Filter by Course or Status, then click Review on a card.",
    "Click Start Review (or Resume Review if it was sent back).",
    "Enter the Score (a whole number) and write Coach Feedback; attach feedback files if useful.",
    "Click Save Mark to keep working, then send the review when you are sure.",
  ],
  tips: ["If the assignment allows it, click Return for Revision to ask for a new attempt, with what to change.", "The student sees the feedback once the result is published."],
};

const marking: HelpTopic = {
  id: "coach-marking", paths: ["/mentor/marking"], title: "Marking",
  summary: "Test papers given to you to mark, with each student's name and school.",
  steps: [
    "Choose Show: To mark (your choice is remembered). Marked and All show the rest.",
    "Open a paper by its code. The answer is on the left, the marks on the right.",
    "For each question, enter the marks and a comment if useful; add an Overall comment if you want. The total updates as you type.",
    "Click Save draft whenever you want; you can come back later.",
    "When every question has marks, click Submit and confirm. The paper goes for approval.",
  ],
  tips: [
    "A paper \"Returned to you\" shows \"Returned for correction\" with the reviewer's reason at the top: correct it and submit again.",
    "If the page says the paper changed in another tab, reload it before you continue.",
    "Suspect cheating, or know whether the student is coming to camp? Click Suspected to Cheat / Coming to Camp on the paper and record it (with a short note if you choose Yes). It never changes the marks.",
    "Something not working? Contact your Head Coach or technical support.",
  ],
};

const archivedMarks: HelpTopic = {
  id: "hc-archived-marks", paths: ["/mentor/archived-marks"], title: "Archived marks",
  summary: "Marks removed when a paper of your subjects was moved to the test it belonged to. They count towards no result and are kept here for reference.",
  steps: ["Search by paper code, student, coach or test.", "Download CSV to keep or share the list."],
};

const archiveTests: HelpTopic = {
  id: "archive-tests", paths: ["/mentor/archive-tests"], title: "Archive tests",
  summary: "Archive duplicate or unused tests of your subjects: hidden from students, marking and the move-a-paper choices, and closed to new answers. Nothing is deleted; they can be restored.",
  steps: ["Find the test under Active tests and click Archive.", "Give the reason (kept in the audit log) and confirm.", "To bring a test back, open Archived tests and click Restore."],
  tips: ["Only a test with no submitted answers can be archived: move its papers to the right test first with \"Wrong test? Move this paper\"."],
};

const questionMarking: HelpTopic = {
  id: "coach-question-marking", paths: ["/mentor/marking/q"], title: "Marking one question",
  summary: "On question-marked tests you mark one question of a paper at a time. You see the whole paper, and you are told which question to mark.",
  steps: [
    "In Questions to mark, click Start marking. The question is held for you while you work.",
    "Read the whole paper; mark only the question shown (\"You are marking Question 2 of 5\").",
    "Enter the marks for this question and a comment if useful. Click Save draft to keep your work.",
    "Click Submit this question. It leaves your list unless it is returned to you.",
    "If you cannot finish, click Give back so another coach can take it.",
  ],
  tips: ["A question you hold is given back automatically after a while without activity.", "If your access to the subject changes, the question is taken away at once and your draft is kept for the Head Coach."],
};

const coachStudents: HelpTopic = {
  id: "coach-students", paths: ["/mentor/students"], title: "Students",
  summary: "Every student of your programmes, at every level. Contact details are not shown.",
  steps: ["Search by name or username; filter by level.", "Click a name to open the student's profile."],
  tips: ["On a student's profile you can change their Olympiad level, with a reason."],
};

const coachResults: HelpTopic = {
  id: "coach-results", paths: ["/mentor/results"], title: "Results",
  summary: "Published test results of the students of your programmes.",
  steps: ["Click a test to see its students with their totals.", "Click a student to see their published result."],
};

const sharedReports: HelpTopic = {
  id: "coach-reports", paths: ["/mentor/reports", "/mentor/camp-files/*/*"], title: "Shared reports",
  summary: "Reports an Administrator shared with you. Each shows only the rows you are allowed to see.",
  steps: ["Click a report to open it.", "Download it if your access allows."],
};

const coachMarksReports: HelpTopic = {
  id: "coach-marks-reports", paths: ["/mentor/marks-reports"], title: "Marks reports",
  summary: "The marks report of the subjects your Head Coach gave you: every student's marks, filters, Excel and PDF, and changing approved marks.",
  steps: [
    "No subject listed? Ask the Head Coach of your subject to give you access.",
    "Choose the subject and the test; add filters (Level, school, More filters on any column, the total or a question).",
    "To correct an approved mark, click it, enter the new mark and the reason, and save. It changes at once and the total follows.",
    "Your changes are listed under My mark changes; the Head Coach sees them too.",
  ],
  tips: ["The old mark is kept as history; every change records who made it, when and why.", "Suspected to Cheat and Coming to Camp can be recorded from the report too."],
};

/** Competitions (2026-12-08): registrations (Head Coaches and ROF Staff with the permission) and resources. */
const competitions: HelpTopic = {
  id: "coach-competitions", paths: ["/mentor/competitions"], title: "Competitions",
  summary: "Schools registered for the competitions (when you have access) and the competition resources.",
  steps: [
    "Registrations: search and filter the schools, open one to see its details and status history.",
    "Resources: browse by category, or — with resource access — add a resource, preview it, then publish it.",
  ],
  tips: ["Student numbers are the schools' estimates.", "Students and teachers see published resources only."],
};

/** Predefined e-mails (owner 2026-12-09): Coaches, Head Coaches and ROF Staff given sending access. */
const predefinedEmails: HelpTopic = {
  id: "coach-predefined-emails", paths: ["/mentor/predefined-emails"], title: "Send e-mails",
  summary: "Send e-mails prepared by the Rwanda Olympiad Foundation to schools, people and addresses you choose (when you have been given sending access).",
  steps: [
    "Choose the e-mail.",
    "Add recipients: Schools (their e-mail addresses are shown; untick any you don't want), People in the LMS, or E-mail addresses you type.",
    "Check the final list, remove anyone you don't want, add extra documents if needed and look at the preview.",
    "Click Send and confirm. My sendings shows each recipient's delivery.",
  ],
  tips: ["Each address receives the e-mail once, even if it is in the list twice."],
};

export const COACH_GUIDE: RoleGuide = {
  role: "COACH",
  audience: "Coaches",
  gettingStarted: [openWebsite, signIn, forgotPassword, phoneMenu],
  topics: [coachDashboard, courses, assignments, reviews, marking, questionMarking, archiveTests, coachMarksReports, coachStudents, coachResults, sharedReports, competitions, predefinedEmails, communicationGroups, discussion, notifications, profile, otherProfile, settings, userGuide, markingGuide],
};

const programme: HelpTopic = {
  id: "hc-programme", paths: ["/mentor/programme"], title: "Programme",
  summary: "The programmes you head: students, coaches, course access, coach permissions and progress.",
  steps: [
    "Choose the programme if you head several, then a view.",
    "Students: click Add a student (only students in no programme yet), or End membership on a row.",
    "Coaches: click Invite a coach; the coach receives an e-mail to set their password.",
    "Course access: choose the Coach, the Course and the Division, then click Give access.",
    "Coach permissions: turn a part off, write the reason, then click Take it away.",
  ],
  tips: ["Ending a membership keeps the person's account, work and results; you can add them back.", "Overview, Student progress, Coach activity and Activity log are for following the programme."],
};

const tests: HelpTopic = {
  id: "hc-tests", paths: ["/mentor/tests"], title: "Tests",
  summary: "Tests of the subjects you head: create, publish, give extensions, share the marking, review and publish results.",
  steps: [
    "Click New test: fill in the details, add the questions (they must add up to the maximum marks) and the paper and marking guide, then Create test.",
    "Open the draft and click Publish when it is ready.",
    "Follow the Submissions tab; give more time in Extensions (one student, one teacher or the whole test, with a reason).",
    "In Markers & distribution, tick coaches and click Distribute, or assign papers one by one.",
    "In Review, approve, return for correction, ask for a second marking or choose the mark.",
    "In Publishing, click Publish N approved results.",
  ],
  tips: ["The History tab keeps every change and decision; it cannot be edited.", "Rankings are internal: only Administrators and the subject's Head Coaches see them."],
};

const markingOverview: HelpTopic = {
  id: "hc-marking-overview", paths: ["/mentor/marking-overview"], title: "Marking overview",
  summary: "Every paper's marking status, each test's progress and each coach's workload, for the subjects you head.",
  steps: ["Choose a test to follow it.", "Open a paper waiting for approval to review it.", "Look at the coaches' workload before you distribute more papers."],
};

/** Olympiad Camp Invitations (owner 2026-12-06): Head Coaches and ROF Staff given sending access. */
const campInvitations: HelpTopic = {
  id: "hc-camp-invitations", paths: ["/mentor/camp-invitations"], title: "Camps",
  summary: "The December Camps (when you have been given sending access): select students, publish their letters and follow their confirmations.",
  steps: ["Select students: choose the camp, filter the students, tick them and click Assign (nothing is sent yet).", "Review & publish: check the students by school, preview the letters, check the school recipients, then Publish.", "Dashboard and Invitations: confirmations, expected arrivals and e-mail delivery; remind, retry, resend, export."],
  tips: ["Each school receives one e-mail with the school letter listing its selected students; its teachers see the letters and answers in their portal.", "Retry sends only failed e-mails again; Resend needs a reason.",
    "Notify: tick students under Invitations (or choose a camp) to tell their schools, people in the LMS or any e-mail address, with the letters attached. Notices lists what was sent; Withdraw stops a person seeing the students."],
};

/** Camp invitations an administrator shared with a coach (owner 2026-12-11). */
const campShared: HelpTopic = {
  id: "hc-camp-shared", paths: ["/mentor/camp-shared"], title: "Shared camp invitations",
  summary: "Students invited to the Olympiad camps that the foundation shared with you: their school, Olympiad, camp, answer and letter.",
  steps: ["Open Shared camp invitations in the menu, or the link in the e-mail you received.", "Search a student, school or camp.", "Click Letter to read a student's letter, or the download button to keep it."],
  tips: ["You see only the students shared with you, for as long as the foundation keeps them shared."],
};

const marksReports: HelpTopic = {
  id: "hc-marks-reports", paths: ["/mentor/marks-reports"], title: "Marks reports",
  summary: "Question-by-question marks of every student who submitted, for the programmes you head, with your choice of student details; Excel and PDF.",
  steps: ["Choose the programme, then the test and any filters (Level is the class, S1–S6; More filters lets you filter on any column, the total, a question or Suspected to Cheat / Coming to Camp).", "Tick the student details to show and order them; save the layout to reuse it.", "Check the preview, then export Excel or PDF, or a student's own PDF."],
  tips: ["— means not marked or not yet approved; 0 is a real approved zero.", "A total appears only when every question is approved.",
    "After the total: Suspected to Cheat, Coming to Camp and Submitted Paper (Open paper). Click a value to record or change it; the marks never change and every change is kept with your name.",
    "Coach access: open it to let a Coach use this subject's report. The marks they change apply at once and are listed under Mark changes made by Coaches (old → new, reason, who, when)."],
};

const testReports: HelpTopic = {
  id: "hc-test-reports", paths: ["/mentor/test-reports"], title: "Test reports",
  summary: "Published tests with their submissions, approved results and figures.",
  steps: ["Choose a test.", "Read or export the figures."],
};

export const HEAD_COACH_GUIDE: RoleGuide = {
  role: "HEAD_COACH",
  audience: "Head Coaches",
  gettingStarted: [openWebsite, signIn, forgotPassword, phoneMenu],
  topics: [
    { ...coachDashboard, summary: "What is happening in your programmes: tests, papers awaiting approval and your coaches' work." },
    programme, tests, markingOverview, marksReports, campInvitations, campShared, predefinedEmails, competitions, archiveTests, archivedMarks, testReports, courses, assignments, reviews, sharedReports, communicationGroups, discussion, notifications, profile, otherProfile, settings, userGuide, markingGuide,
  ],
};
