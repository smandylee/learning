import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `sampler_demographic` add column `stroke_subtype` json null')
  await knex.raw('alter table `sampler_demographic` add column `stroke_subtype_others` text null')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `sampler_demographic` drop column `stroke_subtype_others`')
  await knex.raw('alter table `sampler_demographic` drop column `stroke_subtype`')
}
