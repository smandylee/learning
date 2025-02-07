import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('b2_form'))) {
    await knex.schema.createTable('b2_form', table => {
      table.increments('id').references('sampler.id')
      table.text('note').nullable()
      table.text('pressureFilter').nullable()
      table.specificType('areaRight', 'real').nullable()
      table.specificType('areaLeft', 'real').nullable()
      table.specificType('areaTotal', 'real').nullable()
      table.specificType('aveRight', 'real').nullable()
      table.specificType('aveLeft', 'real').nullable()
      table.specificType('aveTotal', 'real').nullable()
      table.specificType('maxRight', 'real').nullable()
      table.specificType('maxLeft', 'real').nullable()
      table.specificType('maxTotal', 'real').nullable()
      table.specificType('forceRight', 'real').nullable()
      table.specificType('forceLeft', 'real').nullable()
      table.specificType('forceTotal', 'real').nullable()
      table.timestamps(false, true)
    })
  }
  await knex.schema.dropTableIfExists('sampler_data')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('sampler_data'))) {
    await knex.schema.createTable('sampler_data', table => {
      table.increments('id').references('sampler.id')
      table.text('patientName').notNullable()
      table.enum('gender', ['Male', 'Female', 'Others']).nullable()
      table.text('dateOfBirth').nullable()
      table.text('scanDateTime').nullable()
      table.text('examDateTime').nullable()
      table.text('note').nullable()
      table.text('pressureFilter').nullable()
      table.specificType('areaRight', 'real').nullable()
      table.specificType('areaLeft', 'real').nullable()
      table.specificType('areaTotal', 'real').nullable()
      table.specificType('aveRight', 'real').nullable()
      table.specificType('aveLeft', 'real').nullable()
      table.specificType('aveTotal', 'real').nullable()
      table.specificType('maxRight', 'real').nullable()
      table.specificType('maxLeft', 'real').nullable()
      table.specificType('maxTotal', 'real').nullable()
      table.specificType('forceRight', 'real').nullable()
      table.specificType('forceLeft', 'real').nullable()
      table.specificType('forceTotal', 'real').nullable()
      table.timestamps(false, true)
    })
  }
  await knex.schema.dropTableIfExists('b2_form')
}
