import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `action` add column `min_score` real null')
  await knex.raw('alter table `action` add column `max_score` real null')
  await knex.raw('alter table `action` add column `pass_score` real null')
  await knex.schema.alterTable(`action_perform`, table => table.dropColumn(`facial_transformation_matrixes`))
  {
    const rows = await knex.select('id', 'face_landmarks').from('action_perform')
    await knex.raw('alter table `action_perform` drop column `face_landmarks`')
    await knex.raw("alter table `action_perform` add column `face_landmarks` BLOB null")
    for (let row of rows) {
      await knex('action_perform').update({ face_landmarks: row.face_landmarks }).where({ id: row.id })
    }
  }
  {
    const rows = await knex.select('id', 'face_blendshapes').from('action_perform')
    await knex.raw('alter table `action_perform` drop column `face_blendshapes`')
    await knex.raw("alter table `action_perform` add column `face_blendshapes` BLOB null")
    for (let row of rows) {
      await knex('action_perform').update({ face_blendshapes: row.face_blendshapes }).where({ id: row.id })
    }
  }
  {
    const rows = await knex.select('id', 'tongue_landmarks').from('action_perform')
    await knex.raw('alter table `action_perform` drop column `tongue_landmarks`')
    await knex.raw("alter table `action_perform` add column `tongue_landmarks` BLOB null")
    for (let row of rows) {
      await knex('action_perform').update({ tongue_landmarks: row.tongue_landmarks }).where({ id: row.id })
    }
  }
  await knex.raw('alter table `action_perform` add column `timestamps` BLOB null')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable(`action_perform`, table => table.dropColumn(`timestamps`))
  {
    const rows = await knex.select('id', 'tongue_landmarks').from('action_perform')
    await knex.raw('alter table `action_perform` drop column `tongue_landmarks`')
    await knex.raw("alter table `action_perform` add column `tongue_landmarks` blob null")
    for (let row of rows) {
      await knex('action_perform').update({ tongue_landmarks: row.tongue_landmarks }).where({ id: row.id })
    }
  }
  {
    const rows = await knex.select('id', 'face_blendshapes').from('action_perform')
    await knex.raw('alter table `action_perform` drop column `face_blendshapes`')
    await knex.raw("alter table `action_perform` add column `face_blendshapes` blob null")
    for (let row of rows) {
      await knex('action_perform').update({ face_blendshapes: row.face_blendshapes }).where({ id: row.id })
    }
  }
  {
    const rows = await knex.select('id', 'face_landmarks').from('action_perform')
    await knex.raw('alter table `action_perform` drop column `face_landmarks`')
    await knex.raw("alter table `action_perform` add column `face_landmarks` blob null")
    for (let row of rows) {
      await knex('action_perform').update({ face_landmarks: row.face_landmarks }).where({ id: row.id })
    }
  }
  await knex.raw('alter table `action_perform` add column `facial_transformation_matrixes` blob null')
  await knex.schema.alterTable(`action`, table => table.dropColumn(`pass_score`))
  await knex.schema.alterTable(`action`, table => table.dropColumn(`max_score`))
  await knex.schema.alterTable(`action`, table => table.dropColumn(`min_score`))
}
