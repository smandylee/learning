import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `action` drop column `pass_score`')
  await knex.raw('alter table `action` add column `score_mean` real null')
  await knex.raw('alter table `action` add column `score_deviation` real null')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `action` drop column `score_deviation`')
  await knex.raw('alter table `action` drop column `score_mean`')
  await knex.raw('alter table `action` add column `pass_score` real null')
}
