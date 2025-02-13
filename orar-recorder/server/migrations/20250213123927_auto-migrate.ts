import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `action` add column `score_average` real null')
  await knex.raw('alter table `action` add column `score_standard_deviation` real null')
  await knex.raw('alter table `action_sample` add column `z_score` real null')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `action_sample` drop column `z_score`')
  await knex.raw('alter table `action` drop column `score_standard_deviation`')
  await knex.raw('alter table `action` drop column `score_average`')
}
