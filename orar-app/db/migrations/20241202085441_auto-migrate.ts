import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('action_perform', table => {
    table.renameColumn('perform_time', 'submit_time')
  })
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('action_perform', table => {
    table.renameColumn('submit_time', 'perform_time')
  })
}
