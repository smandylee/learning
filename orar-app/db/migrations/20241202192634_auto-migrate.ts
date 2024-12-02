import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `relative` drop column `last_name`')
  await knex.raw('alter table `relative` drop column `first_name`')
  await knex.raw('alter table `relative` add column `nickname` text null')
  await knex.raw('alter table `relative` add column `fullname` text null')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `relative` drop column `fullname`')
  await knex.raw('alter table `relative` drop column `nickname`')
  await knex.raw('alter table `relative` add column `first_name` text null')
  await knex.raw('alter table `relative` add column `last_name` text null')
}
