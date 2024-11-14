import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('tom_form'))) {
    await knex.schema.createTable('tom_form', table => {
      table.increments('id')
      table.specificType('dysarthria_impairment_score', 'real').nullable()
      table.specificType('dysphagia_impairment_score', 'real').nullable()
      table.specificType('tongue_strength_score', 'real').nullable()
      table.specificType('tongue_rom_score', 'real').nullable()
      table.specificType('tongue_coordination_score', 'real').nullable()
      table.specificType('lips_strength_score', 'real').nullable()
      table.specificType('lips_rom_score', 'real').nullable()
      table.specificType('lips_coordination_score', 'real').nullable()
      table.specificType('jaw_strength_score', 'real').nullable()
      table.specificType('jaw_rom_score', 'real').nullable()
      table.specificType('jaw_coordination_score', 'real').nullable()
      table.specificType('articulation_score', 'real').nullable()
      table.specificType('prosody_score', 'real').nullable()
      table.specificType('resonance_score', 'real').nullable()
      table.specificType('phonation_score', 'real').nullable()
      table.specificType('respiration_score', 'real').nullable()
      table.specificType('oral_dysphagia_score', 'real').nullable()
      table.specificType('pharyngeal_dysphagia_score', 'real').nullable()
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('tom_form')
}
