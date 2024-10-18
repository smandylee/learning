import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `sampler_demographic` drop column `diet_consumed`')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw("alter table `sampler_demographic` add column `diet_consumed` text null check(`diet_consumed` in ('liquid_0','liquid_1','liquid_2','liquid_3','liquid_4','solid_4','solid_5','solid_6','solid_7'))")
}
