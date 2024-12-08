import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `action_perform` drop column `remark`')

  if (!(await knex.schema.hasTable('diagnosis_report_action'))) {
    await knex.schema.createTable('diagnosis_report_action', table => {
      table.increments('id')
      table.integer('diagnosis_report_id').unsigned().notNullable().references('diagnosis_report.id')
      table.integer('action_id').unsigned().notNullable().references('action.id')
      table.text('remark').nullable()
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('diagnosis_report_action')
  await knex.raw('alter table `action_perform` add column `remark` text null')
}
