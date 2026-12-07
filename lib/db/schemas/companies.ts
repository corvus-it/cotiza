import { check, integer, pgTable, timestamp, varchar } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const companies = pgTable("companies", {
	id: integer().primaryKey().generatedAlwaysAsIdentity(),
	rut: varchar("rut", { length: 20 }).notNull().unique("companies_rut_key"),
	name: varchar("name", { length: 150 }).notNull(),
	// Giro comercial. Ver .harness/sql/005_mi_empresa.sql (columnas nuevas).
	businessActivity: varchar("business_activity", { length: 255 }),
	email: varchar("email", { length: 150 }),
	phone: varchar("phone", { length: 30 }),
	address: varchar("address", { length: 255 }),
	commune: varchar("commune", { length: 80 }),
	city: varchar("city", { length: 80 }),
	website: varchar("website", { length: 255 }),
	logo: varchar("logo", { length: 500 }),
	// Plan elegido en el registro público. Ver .harness/sql/009_companies_plan.sql.
	plan: varchar("plan", { length: 20 }),
	createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
	// NULL = pendiente de activación (pago). Ver .harness/sql/010_companies_activation.sql.
	activatedAt: timestamp("activated_at", { withTimezone: true }),
}, (table) => [
	check("companies_plan_check", sql`${table.plan} IS NULL OR ${table.plan} IN ('taller', 'pro')`),
]);

export type Company = typeof companies.$inferSelect;
export type NewCompany = typeof companies.$inferInsert;
