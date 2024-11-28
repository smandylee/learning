import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('action_perform'))) {
    await knex.schema.createTable('action_perform', table => {
      table.increments('id')
      table.integer('action_id').unsigned().notNullable().references('action.id')
      table.integer('patient_id').unsigned().notNullable().references('patient.id')
      table.boolean('is_diagnosis').nullable()
      table.boolean('is_training').nullable()
      table.integer('perform_time').notNullable()
      table.integer('duration').notNullable()
      table.binary('face_landmarks').nullable()
      table.binary('face_blendshapes').nullable()
      table.binary('facial_transformation_matrixes').nullable()
      table.binary('tongue_landmarks').nullable()
      table.specificType('score', 'real').nullable()
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('action_perform')
}
