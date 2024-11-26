import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `user` add column `first_name` text null')
  await knex.raw('alter table `user` add column `last_name` text null')
  await knex.raw("alter table `user` add column `gender` text null check(`gender` in ('male','female','non-binary'))")

  if (!(await knex.schema.hasTable('clinician'))) {
    await knex.schema.createTable('clinician', table => {
      table.increments('id')
      table.text('code').nullable().unique()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('address'))) {
    await knex.schema.createTable('address', table => {
      table.increments('id')
      table.text('room').nullable()
      table.text('floor').nullable()
      table.text('building').nullable()
      table.text('phase').nullable()
      table.text('estate').nullable()
      table.text('street_number').nullable()
      table.text('street').nullable()
      table.text('district').nullable()
      table.text('region').nullable()
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('patient'))) {
    await knex.schema.createTable('patient', table => {
      table.increments('id')
      table.text('code').nullable().unique()
      table.integer('address_id').unsigned().nullable().references('address.id')
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('relative'))) {
    await knex.schema.createTable('relative', table => {
      table.increments('id')
      table.integer('patient_id').unsigned().notNullable().references('patient.id')
      table.text('relationship').nullable()
      table.text('first_name').nullable()
      table.text('last_name').nullable()
      table.text('tel').nullable()
      table.text('email').nullable()
      table.timestamps(false, true)
    })
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('relative')
  await knex.schema.dropTableIfExists('patient')
  await knex.schema.dropTableIfExists('address')
  await knex.schema.dropTableIfExists('clinician')
  await knex.schema.alterTable(`user`, table => table.dropColumn(`gender`))
  await knex.schema.alterTable(`user`, table => table.dropColumn(`last_name`))
  await knex.schema.alterTable(`user`, table => table.dropColumn(`first_name`))
}
