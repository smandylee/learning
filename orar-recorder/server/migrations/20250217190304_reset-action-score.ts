import type { Knex } from 'knex'

export async function up(knex: Knex): Promise<void> {
  await knex.raw('update action_sample set no_score = null')
}

export async function down(knex: Knex): Promise<void> {}
