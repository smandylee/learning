import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('device'))) {
    await knex.schema.createTable('device', table => {
      table.increments('id')
      table.text('user_agent').notNullable()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('file'))) {
    await knex.schema.createTable('file', table => {
      table.increments('id')
      table.integer('device_id').unsigned().notNullable().references('device.id')
      table.text('filename').notNullable().unique()
      table.integer('size').notNullable()
      table.text('mimetype').notNullable()
      table.text('original_filename').nullable()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('level'))) {
    await knex.schema.createTable('level', table => {
      table.increments('id')
      table.text('name').notNullable().unique()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('log'))) {
    await knex.schema.createTable('log', table => {
      table.increments('id')
      table.integer('device_id').unsigned().nullable().references('device.id')
      table.text('method').notNullable()
      table.text('url').notNullable()
      table.json('input').notNullable()
      table.json('output').notNullable()
      table.integer('time_used').notNullable()
      table.text('user_agent').nullable()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('error'))) {
    await knex.schema.createTable('error', table => {
      table.increments('id')
      table.integer('device_id').unsigned().notNullable().references('device.id')
      table.text('error').notNullable()
      table.text('message').notNullable()
      table.text('name').notNullable()
      table.text('stack').notNullable()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('action'))) {
    await knex.schema.createTable('action', table => {
      table.increments('id')
      table.text('name').notNullable().unique()
      table.text('desc').notNullable()
      table.text('video_file').nullable()
      table.text('cover_image').nullable()
      table.specificType('order', 'real').nullable()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('sampler'))) {
    await knex.schema.createTable('sampler', table => {
      table.increments('id')
      table.text('code').notNullable().unique()
      table.text('name').notNullable().unique()
      table.integer('level_id').unsigned().notNullable().references('level.id')
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('action_sample'))) {
    await knex.schema.createTable('action_sample', table => {
      table.increments('id')
      table.integer('device_id').unsigned().notNullable().references('device.id')
      table.integer('file_id').unsigned().notNullable().references('file.id')
      table.integer('sampler_id').unsigned().notNullable().references('sampler.id')
      table.integer('action_id').unsigned().notNullable().references('action.id')
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('action_sample')
  await knex.schema.dropTableIfExists('sampler')
  await knex.schema.dropTableIfExists('action')
  await knex.schema.dropTableIfExists('error')
  await knex.schema.dropTableIfExists('log')
  await knex.schema.dropTableIfExists('level')
  await knex.schema.dropTableIfExists('file')
  await knex.schema.dropTableIfExists('device')
}
