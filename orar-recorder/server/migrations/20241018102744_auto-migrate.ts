import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `sampler_demographic` add column `moca_corrected_percentile` real null')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `sampler_demographic` drop column `moca_corrected_percentile`')
}
