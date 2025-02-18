import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `action_sample` add column `frames` integer null')
  await knex.raw('alter table `action_sample` add column `fps` real null')
  await knex.raw('alter table `action_sample_score` add column `frames` integer null')
  await knex.raw('alter table `action_sample_score` add column `fps` real null')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `action_sample_score` drop column `fps`')
  await knex.raw('alter table `action_sample_score` drop column `frames`')
  await knex.raw('alter table `action_sample` drop column `fps`')
  await knex.raw('alter table `action_sample` drop column `frames`')
}
