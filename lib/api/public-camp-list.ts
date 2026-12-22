import { api } from "./client";

/** One student of the public December Camp list (GET /public/camp-list, no sign-in; owner 2026-12-22). */
export interface PublicCampStudent {
  id: string;
  studentName: string;
  subject: string;
  schoolName: string | null;
  gradeLevel: string | null;
  gender: "FEMALE" | "MALE" | null;
  response: "PENDING" | "ATTENDING" | "DECLINED";
  arrivalDate: string | null;
  arrivalTime: string | null;
  arrivalPeriod: string | null;
  parentalFormUploaded: boolean;
  /** The public picture, when the student shows it; otherwise null (initials). */
  pictureUrl: string | null;
}

export const publicCampListApi = {
  list: (year: number) => api<{ year: number; students: PublicCampStudent[]; updatedAt: string }>("/public/camp-list", { query: { year }, auth: false }),
};
