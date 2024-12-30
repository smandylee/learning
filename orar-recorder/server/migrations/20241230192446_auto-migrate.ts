import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  {
    const rows = await knex.select('id', 'is_healthy_normal').from('sampler_demographic')
    await knex.raw('alter table `sampler_demographic` drop column `is_healthy_normal`')
    await knex.raw("alter table `sampler_demographic` add column `is_healthy_normal` text null check(`is_healthy_normal` in ('non_stroke','stroke'))")
    for (let row of rows) {
      if (row.is_healthy_normal === 1) {
        row.is_healthy_normal = 'non_stroke'
      } else if (row.is_healthy_normal === 0) {
        row.is_healthy_normal = 'stroke'
      }
      await knex('sampler_demographic').update({ is_healthy_normal: row.is_healthy_normal }).where({ id: row.id })
    }
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  {
    const rows = await knex.select('id', 'is_healthy_normal').from('sampler_demographic')
    await knex.raw('alter table `sampler_demographic` drop column `is_healthy_normal`')
    await knex.raw("alter table `sampler_demographic` add column `is_healthy_normal` boolean null")
    for (let row of rows) {
      await knex('sampler_demographic').update({ is_healthy_normal: row.is_healthy_normal }).where({ id: row.id })
    }
  }
}
