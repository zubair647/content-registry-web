export type RecordType = "Webinar" | "Industrial Session" | "Document" | "Sheet";

export const TYPES: RecordType[] = [
  "Webinar",
  "Industrial Session",
  "Document",
  "Sheet",
];

export interface Rec {
  id: string;
  type: string;
  title: string;
  date: string; // yyyy-MM-dd
  semester: string;
  link: string;
  description: string;
}

export interface PublicUser {
  userId: string;
  role: "admin" | "user";
  displayName: string;
}

export interface AdminUser {
  userId: string;
  role: "admin" | "user";
  displayName: string;
  active: boolean;
  createdAt: string;
}

export interface Bootstrap {
  authed: boolean;
  user?: PublicUser;
  records?: Rec[];
  semesters?: string[];
  types?: string[];
  geminiOn?: boolean;
}

export interface ParsedFilters {
  type: string;
  semester: string;
  months: number[];
  keywords: string[];
  chips: string[];
}
