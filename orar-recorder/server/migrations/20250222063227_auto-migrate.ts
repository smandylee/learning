import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.schema.renameTable('review', 'action_sample_score_check')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.renameTable('action_sample_score_check', 'review')
}
