import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `video` add column `width` integer null')
  await knex.raw('alter table `video` add column `height` integer null')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `video` drop column `height`')
  await knex.raw('alter table `video` drop column `width`')
}
