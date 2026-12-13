/** Help topics every role shares: signing in, passwords, the phone menu, notifications, profile and settings. */
import type { HelpTopic } from "./types";

export const SITE_URL = "https://lms.rwandaolympiadfoundation.org";

export const openWebsite: HelpTopic = {
  id: "start-open",
  paths: [],
  title: "Opening ROF LMS",
  summary: `ROF LMS works in any web browser, on a computer or a phone. Its address is ${SITE_URL}.`,
  steps: [
    `Open ${SITE_URL} in your browser (Chrome, Edge, Firefox or Safari).`,
    "On the home page, click Log in at the top right.",
  ],
  tips: ["Save the address as a bookmark, or add it to your phone's home screen, so you can open it in one tap next time."],
};

export const signIn: HelpTopic = {
  id: "start-sign-in",
  paths: [],
  title: "Signing in",
  summary: "You sign in with your username or your e-mail address, and your password.",
  steps: [
    "In Username or email, type your username (for example aline.uwase) or your e-mail address. Both work.",
    "In Password, type your password. Click the eye icon to check what you typed.",
    "Click Sign in. Your first page opens.",
  ],
  tips: [
    "After 5 wrong passwords in a row from the same device or network, your username is locked there for 15 minutes. Wait, then try again with the right password.",
    "Some accounts are asked one missing detail the first time (date of birth or gender). You give it once, then click Continue.",
  ],
};

export const forgotPassword: HelpTopic = {
  id: "start-forgot",
  paths: [],
  title: "Forgotten password",
  summary: "Choose a new password from a link sent to your e-mail.",
  steps: [
    "On the sign-in page, click Forgot password?.",
    "Type the e-mail address of your account and click Send reset link.",
    "Open the e-mail \"Reset your password\" and click Reset my password. The link works for 30 minutes; only the newest link works.",
    "Type your new password twice (at least 8 characters, with a letter and a number) and click Reset password.",
    "Sign in with the new password. You are signed out on every other device.",
  ],
  tips: ["No e-mail? Check your spam folder. ROF can send a limited number of e-mails each day; if none arrives, try again the next day or contact technical support."],
};

export const phoneMenu: HelpTopic = {
  id: "start-phone",
  paths: [],
  title: "Using ROF LMS on a phone",
  summary: "Every page works on a phone. The menu is hidden to leave room for the page.",
  steps: [
    "Tap the three-line button at the top left to open the menu.",
    "Tap a menu item to go there.",
    "The bell (notifications), Help and your picture stay at the top right.",
  ],
};

export const notifications: HelpTopic = {
  id: "notifications",
  paths: ["/student/notifications", "/teacher/notifications", "/mentor/notifications", "/admin/notifications"],
  title: "Notifications",
  summary: "Everything ROF LMS tells you: new work, results, decisions and messages.",
  steps: [
    "Click the bell at the top right to see the newest notifications, or View all notifications for the full list.",
    "Use All / Unread and the Category list to filter.",
    "Click a notification to open what it is about.",
    "Use the envelope icon to mark one as read or unread, or Mark all as read at the top.",
  ],
  tips: ["Choose which notifications also reach you by e-mail in Settings."],
};

export const profile: HelpTopic = {
  id: "profile",
  paths: ["/student/profile", "/teacher/profile", "/mentor/profile", "/admin/profile"],
  title: "My Profile",
  summary: "Your picture and account details.",
  steps: [
    "Open your name at the top right, then My Profile.",
    "Change your picture or the details you are allowed to edit, then save.",
  ],
  tips: ["Your password, devices and e-mail notifications are in Settings, not here."],
};

export const otherProfile: HelpTopic = {
  id: "other-profile",
  paths: ["/student/profiles", "/teacher/profiles", "/mentor/profiles", "/admin/profiles"],
  title: "A person's profile",
  summary: "The public part of another person's profile: name, picture and role. Contact details are never shown.",
};

export const settings: HelpTopic = {
  id: "settings",
  paths: ["/student/account", "/teacher/account", "/mentor/account", "/admin/account"],
  title: "Settings",
  summary: "Your sign-in details, password, devices and notification e-mails.",
  steps: [
    "To change your password: type your Current password, then the New password twice (at least 8 characters, with a letter and a number), and click Change password.",
    "Under devices, sign out a device you no longer use, or sign out everywhere.",
    "Under notification e-mails, choose what also reaches you by e-mail.",
  ],
  tips: ["Your username and e-mail are changed by an Administrator, on request."],
};

export const discussion: HelpTopic = {
  id: "discussion",
  paths: ["/discussions", "/student/discussions", "/mentor/discussions", "/admin/discussions"],
  title: "Discussion",
  summary: "Questions and answers about a course or an assignment.",
  steps: [
    "Read the topic and its comments.",
    "Type in \"Write a comment...\" and send it. You can Reply to a comment.",
    "Edit or Delete your own comments with the buttons under them.",
  ],
  tips: ["Be kind and stay on the subject. A comment can be reported to the moderators."],
};

/** Communication Groups (owner 2026-12-13): every role. */
export const communicationGroups: HelpTopic = {
  id: "communication-groups",
  paths: ["/student/communication-groups", "/teacher/communication-groups", "/mentor/communication-groups", "/admin/communication-groups"],
  title: "Communication Groups",
  summary: "Groups of people who work together (a camp, a competition, a team): see the members, talk together, read the announcements.",
  steps: [
    "Open Communication Groups in the menu. My groups lists the groups you belong to; Groups I manage, the ones you run.",
    "Open a group. Overview shows its administrators and the latest messages; Members shows everyone with their picture and username.",
    "In Discussions, write a message (you can attach a file) or reply to someone. Announcements are the important messages from the group's administrators.",
    "Edit or delete your own messages. Report a message that is not appropriate: the group's moderators will look at it.",
    "Group administrators also add and remove members, e-mail everyone in the group (Emails), and change the group in Settings.",
  ],
  tips: [
    "Only the members of a group see it. If you are removed from a group, it disappears from your list.",
    "You receive a notification when you are added to a group, for each announcement, when someone replies to you, and at most once an hour when there are new messages.",
  ],
};

export const userGuide: HelpTopic = {
  id: "user-guide",
  paths: ["/student/guide", "/teacher/guide", "/mentor/guide", "/admin/guide"],
  title: "User guide",
  summary: "This guide, inside the system: every page explained, starting from signing in. Nothing to download.",
  steps: [
    "Open it from your profile menu (User guide), or press Help on any page and choose Open the full user guide.",
    "Click a title under Contents to go straight to that page's explanation, or type a word in Search the guide.",
    "To print it or send it to someone, choose Download as PDF.",
  ],
  tips: ["Each section has a link of its own: copy it from the address bar to point someone to it."],
};

export const markingGuide: HelpTopic = {
  id: "marking-guide",
  paths: ["/student/marking-guide", "/teacher/marking-guide", "/mentor/marking-guide", "/admin/marking-guide"],
  title: "Marking guide",
  summary: "How a test is marked question by question: what the Head Coach does, what a coach does, with the whole process and a screenshot of each step.",
  steps: [
    "Open it from the user guide (Marking guide), or from How marking works on the Marking page and on a test's Question marking tab.",
    "Head Coaches: Part 1 (set up the marking) and Part 3 (review and decide). Coaches: Part 2 (mark your questions).",
    "If something goes wrong, the table at the end explains each message and what to do.",
  ],
  tips: ["The screenshots come from a test environment: every name, paper code and answer in them is invented."],
};
