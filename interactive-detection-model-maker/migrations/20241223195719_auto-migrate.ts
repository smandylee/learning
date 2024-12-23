import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('class'))) {
    await knex.schema.createTable('class', table => {
      table.increments('id')
      table.text('class_name').notNullable()
      table.integer('num_keypoints').notNullable()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('keypoint_template'))) {
    await knex.schema.createTable('keypoint_template', table => {
      table.increments('id')
      table.integer('class_id').unsigned().notNullable().references('class.id')
      table.integer('index').notNullable()
      table.integer('x').notNullable()
      table.integer('y').notNullable()
      table.text('color').nullable()
      table.text('keypoint_name').nullable()
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('keypoint_template')
  await knex.schema.dropTableIfExists('class')
}
