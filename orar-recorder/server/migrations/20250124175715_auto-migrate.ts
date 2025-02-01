import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('b3_form', table => {
    table.renameColumn('read_semg_chewing_b3', 'reading_mg_dL')
  })
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('b3_form', table => {
    table.renameColumn('reading_mg_dL', 'read_semg_chewing_b3')
  })
}
