import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('person'))) {
    await knex.schema.createTable('person', table => {
      table.increments('id')
      table.text('name').notNullable()
      table.enum('group', ['train', 'val', 'test']).nullable()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('action'))) {
    await knex.schema.createTable('action', table => {
      table.increments('id')
      table.text('name').notNullable()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('video'))) {
    await knex.schema.createTable('video', table => {
      table.increments('id')
      table.integer('person_id').unsigned().notNullable().references('person.id')
      table.integer('action_id').unsigned().notNullable().references('action.id')
      table.text('filename').notNullable()
      table.integer('duration').nullable()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('image'))) {
    await knex.schema.createTable('image', table => {
      table.increments('id')
      table.integer('video_id').unsigned().notNullable().references('video.id')
      table.integer('timestamp').notNullable()
      table.text('filename').notNullable()
    })
  }

  if (!(await knex.schema.hasTable('bounding_box'))) {
    await knex.schema.createTable('bounding_box', table => {
      table.increments('id')
      table.integer('image_id').unsigned().notNullable().references('image.id')
      table.integer('x').notNullable()
      table.integer('y').notNullable()
      table.integer('width').notNullable()
      table.integer('height').notNullable()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('keypoint'))) {
    await knex.schema.createTable('keypoint', table => {
      table.increments('id')
      table.integer('bounding_box_id').unsigned().notNullable().references('bounding_box.id')
      table.integer('index').notNullable()
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('keypoint')
  await knex.schema.dropTableIfExists('bounding_box')
  await knex.schema.dropTableIfExists('image')
  await knex.schema.dropTableIfExists('video')
  await knex.schema.dropTableIfExists('action')
  await knex.schema.dropTableIfExists('person')
}
