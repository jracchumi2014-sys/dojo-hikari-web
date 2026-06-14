export interface Lead {
  id: number;
  name: string;
  age: number;
  phone: string;
  interest: string;
  notes?: string;
  createdAt: string;
}

export interface Contact {
  id: number;
  name: string;
  email: string;
  phone?: string;
  message: string;
  createdAt: string;
}

export interface Member {
  id: number;
  lastName: string;
  firstName: string;
  phone: string;
  email: string;
  dob?: string;
  gender?: string;
  address?: string;
  parentName?: string;
  parentPhone?: string;
  parentRelationship?: string;
  role?: "usuario" | "alumno";
  shift?: string;
  createdAt: string;
}

export interface Photo {
  id: number;
  url: string;
  title: string;
  category: "todos" | "clases" | "graduaciones" | "sede";
  desc: string;
  createdAt?: string;
}

export interface DojoConfig {
  kidsAge: string;
  kidsSchedule: string;
  teensSchedule: string;
  adultsSchedule: string;
}

export interface DojoCategoryStat {
  interest: string;
  count: number;
}

export interface DojoWeeklyStat {
  day: string;
  count: number;
}

export interface DojoAgeGroupStat {
  generation: string;
  count: number;
}

export interface DojoStats {
  totalLeads: number;
  totalContacts: number;
  totalMembers: number;
  categories: DojoCategoryStat[];
  weekly: DojoWeeklyStat[];
  ageGroups: DojoAgeGroupStat[];
  leads: Lead[];
  contacts: Contact[];
  members: Member[];
  photos?: Photo[];
  config?: DojoConfig;
}

export type ChatbotState =
  | "IDLE"
  | "FAQ_MENU"
  | "COLLECT_NAME"
  | "COLLECT_AGE"
  | "COLLECT_PHONE"
  | "COLLECT_CONFIRM_TRIAL"
  | "COMPLETED";

export interface ChatMessage {
  id: string;
  sender: "bot" | "user";
  text: string;
  timestamp: string;
  quickReplies?: string[];
}
