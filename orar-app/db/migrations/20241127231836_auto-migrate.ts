import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('diagnosis_report'))) {
    await knex.schema.createTable('diagnosis_report', table => {
      table.increments('id')
      table.integer('patient_id').unsigned().notNullable().references('patient.id')
      table.integer('diagnosis_time').notNullable()
      table.specificType('tongue_strength_score', 'real').nullable()
      table.specificType('tongue_rom_score', 'real').nullable()
      table.specificType('tongue_coordination_score', 'real').nullable()
      table.specificType('lips_strength_score', 'real').nullable()
      table.specificType('lips_rom_score', 'real').nullable()
      table.specificType('lips_coordination_score', 'real').nullable()
      table.specificType('jaw_strength_score', 'real').nullable()
      table.specificType('jaw_rom_score', 'real').nullable()
      table.specificType('jaw_coordination_score', 'real').nullable()
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('diagnosis_report')
}
