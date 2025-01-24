import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('c3_form', table => {
    table.renameColumn('read_semg_rsst_c3', 'times')
  })
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('c3_form', table => {
    table.renameColumn('times', 'read_semg_rsst_c3')
  })
}
