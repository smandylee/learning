import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('s1_form'))) {
    await knex.schema.createTable('s1_form', table => {
      table.increments('id')
      table.integer('fruits_correct').nullable()
      table.integer('transportation_correct').nullable()
      table.json('fruits').nullable()
      table.json('transportation').nullable()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('s2_form'))) {
    await knex.schema.createTable('s2_form', table => {
      table.increments('id')
      table.enum('time', ['yes', 'partial', 'no']).nullable()
      table.enum('setting_location', ['yes', 'partial', 'no']).nullable()
      table.enum('characters', ['yes', 'partial', 'no']).nullable()
      table.enum('introduction', ['yes', 'partial', 'no']).nullable()
      table.enum('plot', ['yes', 'partial', 'no']).nullable()
      table.enum('conflict', ['yes', 'partial', 'no']).nullable()
      table.enum('resolution_to_conflict', ['yes', 'partial', 'no']).nullable()
      table.enum('conclusion', ['yes', 'partial', 'no']).nullable()
      table.enum('use_of_connectives', ['yes', 'partial', 'no']).nullable()
      table.enum('use_of_complex_sentences', ['yes', 'partial', 'no']).nullable()
      table.enum('use_of_vocabularies', ['yes', 'partial', 'no']).nullable()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('s3_form'))) {
    await knex.schema.createTable('s3_form', table => {
      table.increments('id')
      table.integer('dry_swallow').nullable()
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('s3_form')
  await knex.schema.dropTableIfExists('s2_form')
  await knex.schema.dropTableIfExists('s1_form')
}
