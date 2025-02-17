import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `action_sample` drop column `score_max_file`')
  await knex.raw('alter table `action_sample` drop column `score_min_file`')
  await knex.raw('alter table `action_sample` drop column `score_max_original`')
  await knex.raw('alter table `action_sample` drop column `score_min_original`')
  await knex.raw('alter table `action_sample` drop column `score_max_reversed`')
  await knex.raw('alter table `action_sample` drop column `score_min_reversed`')
  await knex.raw('alter table `action_sample` drop column `score_max`')
  await knex.raw('alter table `action_sample` drop column `score_min`')

  if (!(await knex.schema.hasTable('action_sample_score'))) {
    await knex.schema.createTable('action_sample_score', table => {
      table.increments('id')
      table.integer('action_sample_id').unsigned().notNullable().references('action_sample.id')
      table.text('version').notNullable()
      table.specificType('score_min', 'real').notNullable()
      table.specificType('score_max', 'real').notNullable()
      table.integer('score_min_file_id').unsigned().notNullable().references('file.id')
      table.integer('score_max_file_id').unsigned().notNullable().references('file.id')
      table.boolean('is_final').nullable()
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('action_sample_score')
  await knex.raw('alter table `action_sample` add column `score_min` real null')
  await knex.raw('alter table `action_sample` add column `score_max` real null')
  await knex.raw('alter table `action_sample` add column `score_min_reversed` real null')
  await knex.raw('alter table `action_sample` add column `score_max_reversed` real null')
  await knex.raw('alter table `action_sample` add column `score_min_original` real null')
  await knex.raw('alter table `action_sample` add column `score_max_original` real null')
  await knex.raw('alter table `action_sample` add column `score_min_file` text null')
  await knex.raw('alter table `action_sample` add column `score_max_file` text null')
}
