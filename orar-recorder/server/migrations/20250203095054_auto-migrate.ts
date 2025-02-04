import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `s1_form` add column `fruits_confirmed` boolean null')
  await knex.raw('alter table `s1_form` add column `transportation_confirmed` boolean null')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `s1_form` drop column `transportation_confirmed`')
  await knex.raw('alter table `s1_form` drop column `fruits_confirmed`')
}
