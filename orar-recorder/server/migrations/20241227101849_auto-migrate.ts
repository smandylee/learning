import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('word'))) {
    await knex.schema.createTable('word', table => {
      table.increments('id')
      table.text('word').notNullable()
      table.boolean('is_animal').nullable()
      table.timestamps(false, true)
    })
  }
  await knex.raw('alter table `s8_animal` drop column `animal_name`')
  await knex.schema.alterTable(`s8_animal`, table => table.dropColumn(`sampler_id`))
  await knex.raw('alter table `s8_animal` add column `s8_form_id` integer not null default 0  references `s8_form`(`id`)')
  await knex.raw('alter table `s8_animal` add column `word_id` integer not null references `word`(`id`)')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable(`s8_animal`, table => table.dropColumn(`word_id`))
  await knex.schema.alterTable(`s8_animal`, table => table.dropColumn(`s8_form_id`))
  await knex.raw('alter table `s8_animal` add column `sampler_id` integer not null references `sampler`(`id`)')
  await knex.raw('alter table `s8_animal` add column `animal_name` text not null')
  await knex.schema.dropTableIfExists('word')
}
