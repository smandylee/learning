import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('vital_signs'))) {
    await knex.schema.createTable('vital_signs', table => {
      table.increments('id')
      table.integer('patient_id').unsigned().notNullable().references('patient.id')
      table.specificType('start_blood_oxygen', 'real').nullable()
      table.specificType('start_heart_rate', 'real').nullable()
      table.specificType('end_blood_oxygen', 'real').nullable()
      table.specificType('end_heart_rate', 'real').nullable()
      table.integer('start_time').notNullable()
      table.integer('end_time').notNullable()
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('vital_signs')
}
