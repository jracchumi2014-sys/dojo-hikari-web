import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// Admin users table for login synchronization
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  uid: text("uid").notNull().unique(), // Firebase Auth UID
  email: text("email").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Registered general members/visitors
export const members = pgTable("members", {
  id: serial("id").primaryKey(),
  lastName: text("lastName").notNull(),
  firstName: text("firstName").notNull(),
  phone: text("phone").notNull().unique(),
  email: text("email").notNull(),
  password: text("password").notNull(),
  dob: text("dob"), // YYYY-MM-DD
  gender: text("gender"), // M | F
  address: text("address"),
  parentName: text("parentName"),
  parentPhone: text("parentPhone"),
  parentRelationship: text("parentRelationship"),
  role: text("role").default("usuario"), // 'usuario' (visitor/web account) | 'alumno' (registered active student)
  shift: text("shift"), // Shift choice/training hours for the practitioner
  status: text("status").default("activo"), // 'activo' (active) | 'retirado' (retired/temporarily deactivated)
  createdAt: timestamp("created_at").defaultNow(),
  resetOtp: text("resetOtp"),
  resetOtpExpires: timestamp("resetOtpExpires"),
  resetOtpAttempts: integer("resetOtpAttempts").default(0),
  resetOtpLockedUntil: timestamp("resetOtpLockedUntil"),
  loginAttempts: integer("loginAttempts").default(0),
  lockedUntil: timestamp("lockedUntil"),
});

// Karate attendance logs
export const attendance = pgTable("attendance", {
  id: serial("id").primaryKey(),
  memberId: integer("member_id").notNull(), // links to members.id
  date: text("date").notNull(), // YYYY-MM-DD
  status: text("status").notNull(), // 'p' (presente) | 't' (tarde) | 'f' (falta)
  shift: text("shift"), // 'turno_A' | 'turno_B' | 'turno_C'
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Leads collected via Chatbot
export const leads = pgTable("leads", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  age: integer("age").notNull(),
  phone: text("phone").notNull(),
  interest: text("interest").notNull(), // Class category: 'niño', 'adolescente', 'adulto'
  notes: text("notes"), // Additional generated info or calendar link notes
  createdAt: timestamp("created_at").defaultNow(),
});

// Contact submissions from the Landing Page form
export const contacts = pgTable("contacts", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  message: text("message").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Dojo settings/config table for dynamic schedules, text ranges, etc.
export const settings = pgTable("settings", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(),
  value: text("value").notNull(), // can hold JSON or string values
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Dojo Photos table for dynamic gallery management
export const photos = pgTable("photos", {
  id: serial("id").primaryKey(),
  url: text("url").notNull(),
  title: text("title").notNull(),
  category: text("category").notNull(), // 'clases', 'sede', 'graduaciones'
  desc: text("desc").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Security Incidents for unauthorized attempts / account lockouts
export const securityIncidents = pgTable("security_incidents", {
  id: serial("id").primaryKey(),
  memberId: integer("member_id"), // links to members.id (optional, null if phone not matched)
  phoneAttempted: text("phoneAttempted").notNull(),
  severity: text("severity").default("high"), // 'low', 'medium', 'high', 'critical'
  incidentType: text("incident_type").notNull(), // 'blocked_attempts_exceeded' | 'unauthorized_login_failure'
  ipAddress: text("ipAddress"),
  details: text("details").notNull(),
  resolved: text("resolved").default("no"), // 'no' | 'yes'
  resolvedBy: text("resolvedBy"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Relationships
export const usersRelations = relations(users, ({}) => ({}));
export const membersRelations = relations(members, ({ many }) => ({
  attendance: many(attendance),
  securityIncidents: many(securityIncidents),
}));
export const securityIncidentsRelations = relations(securityIncidents, ({ one }) => ({
  member: one(members, {
    fields: [securityIncidents.memberId],
    references: [members.id],
  }),
}));
export const attendanceRelations = relations(attendance, ({ one }) => ({
  member: one(members, {
    fields: [attendance.memberId],
    references: [members.id],
  }),
}));
export const leadsRelations = relations(leads, ({}) => ({}));
export const contactsRelations = relations(contacts, ({}) => ({}));
export const settingsRelations = relations(settings, ({}) => ({}));
export const photosRelations = relations(photos, ({}) => ({}));
