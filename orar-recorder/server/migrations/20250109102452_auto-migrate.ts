import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `b1_form` drop column `read_semg_resting`')
  await knex.raw('alter table `b1_form` add column `read_semg_resting_b1` boolean null')
  await knex.schema.alterTable('b3_form', table => {
    table.foreign('id').references('sampler.id')
  })
  await knex.raw('alter table `b3_form` drop column `read_semg_chewing`')
  await knex.raw('alter table `b3_form` add column `read_semg_chewing_b3` real null')

  if (!(await knex.schema.hasTable('c1_form'))) {
    await knex.schema.createTable('c1_form', table => {
      table.increments('id')
      table.boolean('read_semg_resting_c1').nullable()
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('c1_form')
  await knex.raw('alter table `b3_form` drop column `read_semg_chewing_b3`')
  await knex.raw('alter table `b3_form` add column `read_semg_chewing` real null')
  await knex.schema.alterTable('b3_form', table => {
    table.dropForeign('id')
  })
  await knex.raw('alter table `b1_form` drop column `read_semg_resting_b1`')
  await knex.raw('alter table `b1_form` add column `read_semg_resting` boolean null')
}
