import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `sampler_demographic` add column `stroke_onset_date_year` integer null')
  await knex.raw('alter table `sampler_demographic` add column `stroke_onset_date_month` integer null')
  await knex.raw('alter table `sampler_demographic` add column `stroke_onset_date_day` integer null')
  await knex.raw('alter table `sampler_demographic` add column `num_of_times_of_stroke` integer null')
  await knex.raw("alter table `sampler_demographic` add column `hemiparesis` text null check(`hemiparesis` in ('left','right','both'))")
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `sampler_demographic` drop column `hemiparesis`')
  await knex.raw('alter table `sampler_demographic` drop column `num_of_times_of_stroke`')
  await knex.raw('alter table `sampler_demographic` drop column `stroke_onset_date_day`')
  await knex.raw('alter table `sampler_demographic` drop column `stroke_onset_date_month`')
  await knex.raw('alter table `sampler_demographic` drop column `stroke_onset_date_year`')
}
