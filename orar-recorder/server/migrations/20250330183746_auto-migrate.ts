import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `ddk_sample_score` add column `action_start_time` real null')
  await knex.raw('alter table `ddk_sample_score` add column `action_end_time` real null')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `ddk_sample_score` drop column `action_end_time`')
  await knex.raw('alter table `ddk_sample_score` drop column `action_start_time`')
}
