import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `file` add column `duration` real null')
  await knex.raw('alter table `file` add column `resolution` text null')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `file` drop column `resolution`')
  await knex.raw('alter table `file` drop column `duration`')
}
