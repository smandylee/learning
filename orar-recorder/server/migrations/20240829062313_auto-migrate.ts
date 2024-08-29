import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `file` add column `compress_start_time` integer null')
  await knex.raw('alter table `file` add column `compress_finish_time` integer null')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `file` drop column `compress_finish_time`')
  await knex.raw('alter table `file` drop column `compress_start_time`')
}
