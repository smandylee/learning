import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `action_sample` add column `score_min_file` text null')
  await knex.raw('alter table `action_sample` add column `score_max_file` text null')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `action_sample` drop column `score_max_file`')
  await knex.raw('alter table `action_sample` drop column `score_min_file`')
}
