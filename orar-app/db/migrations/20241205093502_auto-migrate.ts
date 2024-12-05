import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('training_plan'))) {
    await knex.schema.createTable('training_plan', table => {
      table.increments('id')
      table.integer('patient_id').unsigned().notNullable().references('patient.id')
      table.integer('action_id').unsigned().notNullable().references('action.id')
      table.integer('train_times').notNullable()
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('training_plan')
}
