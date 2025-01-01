import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `word` add column `is_fruit` boolean null')
  await knex.raw('alter table `word` add column `is_transport` boolean null')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `word` drop column `is_transport`')
  await knex.raw('alter table `word` drop column `is_fruit`')
}
