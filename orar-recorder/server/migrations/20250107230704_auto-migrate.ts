import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `file` add column `payload_start_time` real null')
  await knex.raw('alter table `file` add column `payload_finish_time` real null')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `file` drop column `payload_finish_time`')
  await knex.raw('alter table `file` drop column `payload_start_time`')
}
