import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `s8_form` drop column `memory_score`')
  await knex.raw('alter table `s8_form` add column `recall_face_1` boolean null')
  await knex.raw('alter table `s8_form` add column `recall_silk_1` boolean null')
  await knex.raw('alter table `s8_form` add column `recall_church_1` boolean null')
  await knex.raw('alter table `s8_form` add column `recall_flower_1` boolean null')
  await knex.raw('alter table `s8_form` add column `recall_red_1` boolean null')
  await knex.raw('alter table `s8_form` add column `recall_face_2` boolean null')
  await knex.raw('alter table `s8_form` add column `recall_silk_2` boolean null')
  await knex.raw('alter table `s8_form` add column `recall_church_2` boolean null')
  await knex.raw('alter table `s8_form` add column `recall_flower_2` boolean null')
  await knex.raw('alter table `s8_form` add column `recall_red_2` boolean null')

  if (!(await knex.schema.hasTable('s8_animal'))) {
    await knex.schema.createTable('s8_animal', table => {
      table.increments('id')
      table.integer('sampler_id').unsigned().notNullable().references('sampler.id')
      table.specificType('order', 'real').notNullable()
      table.text('animal_name').notNullable()
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('s8_animal')
  await knex.raw('alter table `s8_form` drop column `recall_red_2`')
  await knex.raw('alter table `s8_form` drop column `recall_flower_2`')
  await knex.raw('alter table `s8_form` drop column `recall_church_2`')
  await knex.raw('alter table `s8_form` drop column `recall_silk_2`')
  await knex.raw('alter table `s8_form` drop column `recall_face_2`')
  await knex.raw('alter table `s8_form` drop column `recall_red_1`')
  await knex.raw('alter table `s8_form` drop column `recall_flower_1`')
  await knex.raw('alter table `s8_form` drop column `recall_church_1`')
  await knex.raw('alter table `s8_form` drop column `recall_silk_1`')
  await knex.raw('alter table `s8_form` drop column `recall_face_1`')
  await knex.raw('alter table `s8_form` add column `memory_score` integer null')
}
