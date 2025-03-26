import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  {
    // alter column (ddk_sample_score.total_times) to be nullable

    let ddk_sample_score_rows = await knex.select('*').from('ddk_sample_score')

    await knex.schema.dropTable('ddk_sample_score')

    if (!(await knex.schema.hasTable('ddk_sample_score'))) {
      await knex.schema.createTable('ddk_sample_score', table => {
        table.increments('id')
        table.integer('action_sample_id').unsigned().notNullable().references('action_sample.id')
        table.integer('total_times').nullable()
        table.integer('correct_times').nullable()
        table.text('checker').nullable()
        table.timestamps(false, true)
      })
    }

    for (let row of ddk_sample_score_rows) {
      await knex.insert(row).into('ddk_sample_score')
    }
  }

  {
    // alter column (ddk_sample_score.correct_times) to be nullable

    let ddk_sample_score_rows = await knex.select('*').from('ddk_sample_score')

    await knex.schema.dropTable('ddk_sample_score')

    if (!(await knex.schema.hasTable('ddk_sample_score'))) {
      await knex.schema.createTable('ddk_sample_score', table => {
        table.increments('id')
        table.integer('action_sample_id').unsigned().notNullable().references('action_sample.id')
        table.integer('total_times').nullable()
        table.integer('correct_times').nullable()
        table.text('checker').nullable()
        table.timestamps(false, true)
      })
    }

    for (let row of ddk_sample_score_rows) {
      await knex.insert(row).into('ddk_sample_score')
    }
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  {
    // alter column (ddk_sample_score.correct_times) to be non-nullable

    let ddk_sample_score_rows = await knex.select('*').from('ddk_sample_score')

    await knex.schema.dropTable('ddk_sample_score')

    if (!(await knex.schema.hasTable('ddk_sample_score'))) {
      await knex.schema.createTable('ddk_sample_score', table => {
        table.increments('id')
        table.integer('action_sample_id').unsigned().notNullable().references('action_sample.id')
        table.integer('total_times').notNullable()
        table.integer('correct_times').notNullable()
        table.text('checker').nullable()
        table.timestamps(false, true)
      })
    }

    for (let row of ddk_sample_score_rows) {
      await knex.insert(row).into('ddk_sample_score')
    }
  }

  {
    // alter column (ddk_sample_score.total_times) to be non-nullable

    let ddk_sample_score_rows = await knex.select('*').from('ddk_sample_score')

    await knex.schema.dropTable('ddk_sample_score')

    if (!(await knex.schema.hasTable('ddk_sample_score'))) {
      await knex.schema.createTable('ddk_sample_score', table => {
        table.increments('id')
        table.integer('action_sample_id').unsigned().notNullable().references('action_sample.id')
        table.integer('total_times').notNullable()
        table.integer('correct_times').notNullable()
        table.text('checker').nullable()
        table.timestamps(false, true)
      })
    }

    for (let row of ddk_sample_score_rows) {
      await knex.insert(row).into('ddk_sample_score')
    }
  }
}
