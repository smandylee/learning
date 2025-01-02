import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `video` add column `original_path` text null')
  await knex.raw('update video set original_path = path')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `video` drop column `original_path`')
}
