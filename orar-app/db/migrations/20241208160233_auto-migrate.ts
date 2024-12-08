import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `diagnosis_report` add column `remark` text null')
  await knex.raw('alter table `action_perform` add column `remark` text null')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `action_perform` drop column `remark`')
  await knex.raw('alter table `diagnosis_report` drop column `remark`')
}
