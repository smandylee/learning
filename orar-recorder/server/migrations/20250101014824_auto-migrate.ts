import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `s8_form` add column `orientation_day` boolean null')
  await knex.raw('alter table `s8_form` add column `orientation_month` boolean null')
  await knex.raw('alter table `s8_form` add column `orientation_year` boolean null')
  await knex.raw('alter table `s8_form` add column `orientation_weekday` boolean null')
  await knex.raw('alter table `s8_form` add column `orientation_location` boolean null')
  await knex.raw('alter table `s8_form` add column `orientation_region` boolean null')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `s8_form` drop column `orientation_region`')
  await knex.raw('alter table `s8_form` drop column `orientation_location`')
  await knex.raw('alter table `s8_form` drop column `orientation_weekday`')
  await knex.raw('alter table `s8_form` drop column `orientation_year`')
  await knex.raw('alter table `s8_form` drop column `orientation_month`')
  await knex.raw('alter table `s8_form` drop column `orientation_day`')
}
