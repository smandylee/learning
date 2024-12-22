import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `keypoint` add column `x` integer not null')
  await knex.raw('alter table `keypoint` add column `y` integer not null')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `keypoint` drop column `y`')
  await knex.raw('alter table `keypoint` drop column `x`')
}
