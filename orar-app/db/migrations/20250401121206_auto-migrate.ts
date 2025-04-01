import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `action` drop column `max_score`')
  await knex.raw('alter table `action` drop column `min_score`')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `action` add column `min_score` real null')
  await knex.raw('alter table `action` add column `max_score` real null')
}
