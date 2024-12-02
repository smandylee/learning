import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `user` drop column `last_name`')
  await knex.raw('alter table `user` drop column `first_name`')
  await knex.raw('alter table `user` add column `fullname` text null')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `user` drop column `fullname`')
  await knex.raw('alter table `user` add column `first_name` text null')
  await knex.raw('alter table `user` add column `last_name` text null')
}
