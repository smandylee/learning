import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `service_user` add column `high_blood_pressure` boolean null')
  await knex.raw('alter table `service_user` add column `high_blood_sugar` boolean null')
  await knex.raw('alter table `service_user` add column `high_blood_fat` boolean null')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `service_user` drop column `high_blood_fat`')
  await knex.raw('alter table `service_user` drop column `high_blood_sugar`')
  await knex.raw('alter table `service_user` drop column `high_blood_pressure`')
}
