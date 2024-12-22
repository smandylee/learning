import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('video', table => {
    table.renameColumn('duration', 'seconds')
  })
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('video', table => {
    table.renameColumn('seconds', 'duration')
  })
}
