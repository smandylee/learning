import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('action_sample_no_confidence'))) {
    await knex.schema.createTable('action_sample_no_confidence', table => {
      table.increments('id')
      table.integer('action_sample_id').unsigned().notNullable().references('action_sample.id')
      table.text('model').notNullable()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('action_sample_confidence'))) {
    await knex.schema.createTable('action_sample_confidence', table => {
      table.increments('id')
      table.integer('action_sample_id').unsigned().notNullable().references('action_sample.id')
      table.text('model').notNullable()
      table.specificType('confidence_min', 'real').notNullable()
      table.specificType('confidence_max', 'real').notNullable()
      table.specificType('confidence_avg', 'real').notNullable()
      table.specificType('confidence_median', 'real').notNullable()
      table.integer('confidence_min_file_id').unsigned().notNullable().references('file.id')
      table.integer('confidence_max_file_id').unsigned().notNullable().references('file.id')
      table.integer('confidence_avg_file_id').unsigned().notNullable().references('file.id')
      table.integer('confidence_median_file_id').unsigned().notNullable().references('file.id')
      table.integer('frames').notNullable()
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('action_sample_confidence')
  await knex.schema.dropTableIfExists('action_sample_no_confidence')
}
