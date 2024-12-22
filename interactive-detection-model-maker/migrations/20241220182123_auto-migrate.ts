import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('person', table => {
    table.renameColumn('group', 'group_type')
  })
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('person', table => {
    table.renameColumn('group_type', 'group')
  })
}
