import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `action_sample` add column `score_left` real null')
  await knex.raw('alter table `action_sample` add column `score_right` real null')
  let left_action = await knex('action').where('name', 'Jaw left').select('id').first()
  let right_action = await knex('action').where('name', 'Jaw right').select('id').first()
  if (left_action && right_action) {
    await knex.raw('update `action_sample` set `score_left` = `score_max` where action_id = ?', [left_action.id])
    await knex.raw('update `action_sample` set `score_right` = `score_max` where action_id = ?', [right_action.id])
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `action_sample` drop column `score_right`')
  await knex.raw('alter table `action_sample` drop column `score_left`')
}
