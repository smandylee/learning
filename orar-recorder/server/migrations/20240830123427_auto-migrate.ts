import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  {
    // alter column (action_sample.file_id) to be nullable

    let action_sample_rows = await knex.select('*').from('action_sample')

    await knex.schema.dropTable('action_sample')

    if (!(await knex.schema.hasTable('action_sample'))) {
      await knex.schema.createTable('action_sample', table => {
        table.increments('id')
        table.integer('device_id').unsigned().notNullable().references('device.id')
        table.integer('file_id').unsigned().nullable().references('file.id')
        table.integer('sampler_id').unsigned().notNullable().references('sampler.id')
        table.integer('action_id').unsigned().notNullable().references('action.id')
        table.text('remark').nullable()
        table.integer('upload_time').notNullable()
        table.integer('mark_final_time').nullable()
        table.timestamps(false, true)
      })
    }

    for (let row of action_sample_rows) {
      await knex.insert(row).into('action_sample')
    }
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  {
    // alter column (action_sample.file_id) to be non-nullable

    let action_sample_rows = await knex.select('*').from('action_sample')

    await knex.schema.dropTable('action_sample')

    if (!(await knex.schema.hasTable('action_sample'))) {
      await knex.schema.createTable('action_sample', table => {
        table.increments('id')
        table.integer('device_id').unsigned().notNullable().references('device.id')
        table.integer('file_id').unsigned().notNullable().references('file.id')
        table.integer('sampler_id').unsigned().notNullable().references('sampler.id')
        table.integer('action_id').unsigned().notNullable().references('action.id')
        table.integer('mark_final_time').nullable()
        table.integer('upload_time').notNullable()
        table.text('remark').nullable()
        table.timestamps(false, true)
      })
    }

    for (let row of action_sample_rows) {
      await knex.insert(row).into('action_sample')
    }
  }
}
