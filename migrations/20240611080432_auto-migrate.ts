import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  {
    const rows = await knex.select('id', 'order').from('action')
    await knex.raw('alter table `action` drop column `order`')
    await knex.raw("alter table `action` add column `order` real null")
    for (let row of rows) {
      await knex('action').update({ order: row.order }).where({ id: row.id })
    }
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  {
    const rows = await knex.select('id', 'order').from('action')
    await knex.raw('alter table `action` drop column `order`')
    await knex.raw("alter table `action` add column `order` integer null")
    for (let row of rows) {
      await knex('action').update({ order: row.order }).where({ id: row.id })
    }
  }
}
