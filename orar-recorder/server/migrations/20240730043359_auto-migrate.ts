import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('action_category'))) {
    await knex.schema.createTable('action_category', table => {
      table.increments('id')
      table.text('name').notNullable().unique()
      table.timestamps(false, true)
    })
  }
  await knex.raw('alter table `action` add column `action_category_id` integer null references `action_category`(`id`)')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `action` drop column `action_category_id`')
  await knex.schema.dropTableIfExists('action_category')
}
