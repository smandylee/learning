import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  {
    const rows = await knex.select('id', 'duration').from('video')
    await knex.raw('alter table `video` drop column `duration`')
    await knex.raw("alter table `video` add column `duration` real null")
    for (let row of rows) {
      await knex('video').update({ duration: row.duration }).where({ id: row.id })
    }
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  {
    const rows = await knex.select('id', 'duration').from('video')
    await knex.raw('alter table `video` drop column `duration`')
    await knex.raw("alter table `video` add column `duration` integer null")
    for (let row of rows) {
      await knex('video').update({ duration: row.duration }).where({ id: row.id })
    }
  }
}
