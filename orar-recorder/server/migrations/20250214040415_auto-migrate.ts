import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `action_sample` add column `score_min_original` real null')
  await knex.raw('alter table `action_sample` add column `score_max_original` real null')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `action_sample` drop column `score_max_original`')
  await knex.raw('alter table `action_sample` drop column `score_min_original`')
}
