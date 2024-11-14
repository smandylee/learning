import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  {
    const rows = await knex.select('id', 'level_of_dependence_in_adl').from('sampler_demographic')
    await knex.raw('alter table `sampler_demographic` drop column `level_of_dependence_in_adl`')
    await knex.raw("alter table `sampler_demographic` add column `level_of_dependence_in_adl` text null check(`level_of_dependence_in_adl` in ('independent','partially_dependent','totally_dependent'))")
    for (let row of rows) {
      await knex('sampler_demographic').update({ level_of_dependence_in_adl: row.level_of_dependence_in_adl }).where({ id: row.id })
    }
  }
  {
    const rows = await knex.select('id', 'inclusion_in_main_study').from('sampler_demographic')
    await knex.raw('alter table `sampler_demographic` drop column `inclusion_in_main_study`')
    await knex.raw("alter table `sampler_demographic` add column `inclusion_in_main_study` text null check(`inclusion_in_main_study` in ('yes','no'))")
    for (let row of rows) {
      await knex('sampler_demographic').update({ inclusion_in_main_study: row.inclusion_in_main_study }).where({ id: row.id })
    }
  }
  await knex.schema.alterTable('tom_form', table => {
    table.foreign('id').references('sampler.id')
  })
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('tom_form', table => {
    table.dropForeign('id')
  })
  {
    const rows = await knex.select('id', 'inclusion_in_main_study').from('sampler_demographic')
    await knex.raw('alter table `sampler_demographic` drop column `inclusion_in_main_study`')
    await knex.raw("alter table `sampler_demographic` add column `inclusion_in_main_study` text null")
    for (let row of rows) {
      await knex('sampler_demographic').update({ inclusion_in_main_study: row.inclusion_in_main_study }).where({ id: row.id })
    }
  }
  {
    const rows = await knex.select('id', 'level_of_dependence_in_adl').from('sampler_demographic')
    await knex.raw('alter table `sampler_demographic` drop column `level_of_dependence_in_adl`')
    await knex.raw("alter table `sampler_demographic` add column `level_of_dependence_in_adl` text null")
    for (let row of rows) {
      await knex('sampler_demographic').update({ level_of_dependence_in_adl: row.level_of_dependence_in_adl }).where({ id: row.id })
    }
  }
}
