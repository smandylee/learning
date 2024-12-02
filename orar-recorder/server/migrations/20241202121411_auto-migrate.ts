import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `action_sample` drop column `max_score`')
  await knex.raw('alter table `action_sample` drop column `min_score`')
  await knex.raw('alter table `action_sample` add column `score_min` real null')
  await knex.raw('alter table `action_sample` add column `score_max` real null')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `action_sample` drop column `score_max`')
  await knex.raw('alter table `action_sample` drop column `score_min`')
  await knex.raw('alter table `action_sample` add column `min_score` real null')
  await knex.raw('alter table `action_sample` add column `max_score` real null')
}
