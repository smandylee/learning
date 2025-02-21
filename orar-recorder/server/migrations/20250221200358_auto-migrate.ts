import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('action_sample', table => {
    table.renameColumn('wrong_time', 'wrong_video_time')
  })
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('action_sample', table => {
    table.renameColumn('wrong_video_time', 'wrong_time')
  })
}
