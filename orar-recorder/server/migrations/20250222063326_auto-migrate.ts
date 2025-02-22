import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('action_sample_score_check', table => {
    table.renameColumn('reviewer', 'checker')
  })
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('action_sample_score_check', table => {
    table.renameColumn('checker', 'reviewer')
  })
}
