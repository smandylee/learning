import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('review'))) {
    await knex.schema.createTable('review', table => {
      table.increments('id')
      table.integer('action_sample_score_id').unsigned().notNullable().references('action_sample_score.id')
      table.text('reviewer').notNullable()
      table.specificType('action_score_accuracy', 'real').nullable()
      table.specificType('face_landmark_accuracy', 'real').nullable()
      table.timestamps(false, true)
    })
  }
  let rows = await knex('action_sample_score').select('id', 'accuracy', 'face_landmark_accuracy')
  for (let row of rows) {
    await knex('review').insert({
      reviewer: 'round_1',
      action_sample_score_id: row.id,
      action_score_accuracy: row.accuracy,
      face_landmark_accuracy: row.face_landmark_accuracy,
    })
  }
  await knex.raw('alter table `action_sample_score` drop column `face_landmark_accuracy`')
  await knex.raw('alter table `action_sample_score` drop column `accuracy`')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `action_sample_score` add column `accuracy` real null')
  await knex.raw('alter table `action_sample_score` add column `face_landmark_accuracy` real null')
  let rows = await knex('review').select('action_sample_score_id', 'action_score_accuracy', 'face_landmark_accuracy')
  for (let row of rows) {
    await knex('action_sample_score').update({
      accuracy: row.action_score_accuracy,
      face_landmark_accuracy: row.face_landmark_accuracy,
    }).where('id', row.action_sample_score_id)
  }
  await knex.schema.dropTableIfExists('review')
}
