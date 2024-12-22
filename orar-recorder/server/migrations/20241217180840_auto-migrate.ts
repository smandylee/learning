import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable(`sampler`, table => table.dropColumn(`level_id`))
  await knex.schema.dropTableIfExists('level')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('level'))) {
    await knex.schema.createTable('level', table => {
      table.increments('id')
      table.text('name').notNullable().unique()
      table.timestamps(false, true)
    })
  }
  await knex.raw('alter table `sampler` add column `level_id` integer not null references `level`(`id`)')
}
