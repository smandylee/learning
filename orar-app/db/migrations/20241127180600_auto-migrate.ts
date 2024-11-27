import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `patient` add column `birthday_year` integer null')
  await knex.raw('alter table `patient` add column `birthday_month` integer null')
  await knex.raw('alter table `patient` add column `birthday_day` integer null')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable(`patient`, table => table.dropColumn(`birthday_day`))
  await knex.schema.alterTable(`patient`, table => table.dropColumn(`birthday_month`))
  await knex.schema.alterTable(`patient`, table => table.dropColumn(`birthday_year`))
}
