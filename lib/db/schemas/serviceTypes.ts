import { boolean, integer, pgTable, unique, varchar } from "drizzle-orm/pg-core";
import { companies } from "./companies";

/**
 * Catálogo de tipos de servicio de cada empresa (no se gestiona con drizzle-kit).
 * `name` es UNIQUE por empresa. Ver .harness/sql/011_service_types_por_empresa.sql.
 * Sin borrado: las líneas de presupuesto los referencian; se desactivan con `active`.
 */
export const serviceTypes = pgTable(
	"service_types",
	{
		id: integer().primaryKey().generatedAlwaysAsIdentity(),
		companyId: integer("company_id")
			.notNull()
			.references(() => companies.id),
		name: varchar("name", { length: 80 }).notNull(),
		active: boolean().default(true).notNull(),
	},
	(table) => [unique("service_types_company_id_name_key").on(table.companyId, table.name)],
);

export type ServiceType = typeof serviceTypes.$inferSelect;
export type NewServiceType = typeof serviceTypes.$inferInsert;
