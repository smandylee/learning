import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.schema.renameTable('sample_confidence', 'sample_prediction')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.renameTable('sample_prediction', 'sample_confidence')
}
