import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  {
    const rows = await knex.select('id', 'use_of_denture_occlusion').from('sampler_demographic')
    await knex.raw('alter table `sampler_demographic` drop column `use_of_denture_occlusion`')
    await knex.raw("alter table `sampler_demographic` add column `use_of_denture_occlusion` text check (`use_of_denture_occlusion` in ('nil','partial_upper','partial_lower','partial_upper_and_lower','full'))")
    for (let row of rows) {
      await knex('sampler_demographic').update({ use_of_denture_occlusion: row.use_of_denture_occlusion }).where({ id: row.id })
    }
  }
  {
    const rows = await knex.select('id', 'use_of_denture_occlusion').from('sampler_demographic')
    await knex.raw('alter table `sampler_demographic` drop column `use_of_denture_occlusion`')
    await knex.raw("alter table `sampler_demographic` add column `use_of_denture_occlusion` text null check(`use_of_denture_occlusion` in ('nil','partial_upper','partial_lower','partial_upper_and_lower','full'))")
    for (let row of rows) {
      await knex('sampler_demographic').update({ use_of_denture_occlusion: row.use_of_denture_occlusion }).where({ id: row.id })
    }
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  {
    const rows = await knex.select('id', 'use_of_denture_occlusion').from('sampler_demographic')
    await knex.raw('alter table `sampler_demographic` drop column `use_of_denture_occlusion`')
    await knex.raw("alter table `sampler_demographic` add column `use_of_denture_occlusion` text null check(`use_of_denture_occlusion` in ('nil','partial_upper','partial_lower','full'))")
    for (let row of rows) {
      await knex('sampler_demographic').update({ use_of_denture_occlusion: row.use_of_denture_occlusion }).where({ id: row.id })
    }
  }
  {
    const rows = await knex.select('id', 'use_of_denture_occlusion').from('sampler_demographic')
    await knex.raw('alter table `sampler_demographic` drop column `use_of_denture_occlusion`')
    await knex.raw("alter table `sampler_demographic` add column `use_of_denture_occlusion` text check (`use_of_denture_occlusion` in ('nil','partial_upper','partial_lower','full'))")
    for (let row of rows) {
      await knex('sampler_demographic').update({ use_of_denture_occlusion: row.use_of_denture_occlusion }).where({ id: row.id })
    }
  }
}
