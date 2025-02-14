import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `action_sample` drop column `score_right`')
  await knex.raw('alter table `action_sample` drop column `score_left`')
  await knex.raw('alter table `action_sample` add column `score_min_reversed` real null')
  await knex.raw('alter table `action_sample` add column `score_max_reversed` real null')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `action_sample` drop column `score_max_reversed`')
  await knex.raw('alter table `action_sample` drop column `score_min_reversed`')
  await knex.raw('alter table `action_sample` add column `score_left` real null')
  await knex.raw('alter table `action_sample` add column `score_right` real null')
}
