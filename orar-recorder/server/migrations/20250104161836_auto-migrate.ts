import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `s8_form` add column `fluency_total_word` integer null')
  await knex.raw('alter table `s8_form` add column `fluency_wrong_word` integer null')
  await knex.raw('alter table `s8_form` add column `fluency_repeat_word` integer null')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `s8_form` drop column `fluency_repeat_word`')
  await knex.raw('alter table `s8_form` drop column `fluency_wrong_word`')
  await knex.raw('alter table `s8_form` drop column `fluency_total_word`')
}
