import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('d2_form', table => {
    table.foreign('id').references('sampler.id')
  })
  await knex.raw('alter table `d2_form` drop column `read_semg_pitch_6_input`')
  await knex.raw('alter table `d2_form` drop column `read_semg_pitch_6_done`')
  await knex.raw('alter table `d2_form` drop column `read_semg_pitch_5_input`')
  await knex.raw('alter table `d2_form` drop column `read_semg_pitch_5_done`')
  await knex.raw('alter table `d2_form` drop column `read_semg_pitch_4_input`')
  await knex.raw('alter table `d2_form` drop column `read_semg_pitch_4_done`')
  await knex.raw('alter table `d2_form` drop column `read_semg_pitch_3_input`')
  await knex.raw('alter table `d2_form` drop column `read_semg_pitch_3_done`')
  await knex.raw('alter table `d2_form` drop column `read_semg_pitch_2_input`')
  await knex.raw('alter table `d2_form` drop column `read_semg_pitch_2_done`')
  await knex.raw('alter table `d2_form` drop column `read_semg_pitch_1_input`')
  await knex.raw('alter table `d2_form` drop column `read_semg_pitch_1_done`')
  await knex.raw("alter table `d2_form` add column `low_to_high` text null check(`low_to_high` in ('wfl','reduced_range','monopitch'))")
  await knex.raw("alter table `d2_form` add column `high_to_low` text null check(`high_to_low` in ('wfl','reduced_range','monopitch'))")
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `d2_form` drop column `high_to_low`')
  await knex.raw('alter table `d2_form` drop column `low_to_high`')
  await knex.raw('alter table `d2_form` add column `read_semg_pitch_1_done` boolean null')
  await knex.raw('alter table `d2_form` add column `read_semg_pitch_1_input` text null')
  await knex.raw('alter table `d2_form` add column `read_semg_pitch_2_done` boolean null')
  await knex.raw('alter table `d2_form` add column `read_semg_pitch_2_input` text null')
  await knex.raw('alter table `d2_form` add column `read_semg_pitch_3_done` boolean null')
  await knex.raw('alter table `d2_form` add column `read_semg_pitch_3_input` text null')
  await knex.raw('alter table `d2_form` add column `read_semg_pitch_4_done` boolean null')
  await knex.raw('alter table `d2_form` add column `read_semg_pitch_4_input` text null')
  await knex.raw('alter table `d2_form` add column `read_semg_pitch_5_done` boolean null')
  await knex.raw('alter table `d2_form` add column `read_semg_pitch_5_input` text null')
  await knex.raw('alter table `d2_form` add column `read_semg_pitch_6_done` boolean null')
  await knex.raw('alter table `d2_form` add column `read_semg_pitch_6_input` text null')
  await knex.schema.alterTable('d2_form', table => {
    table.dropForeign('id')
  })
}
