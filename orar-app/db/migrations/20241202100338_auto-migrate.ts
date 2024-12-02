import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  let actions = await knex('action')
  let action_performs = await knex('action_perform')

  await knex('action_perform').delete()
  await knex('action').delete()

  await knex.schema.alterTable(`action`, table => table.dropColumn(`desc`))
  await knex.schema.alterTable(`action`, table => table.dropColumn(`name`))
  await knex.raw('alter table `action` add column `name_en` text null')
  await knex.raw('alter table `action` add column `name_zh_hk` text null')
  await knex.raw('alter table `action` add column `name_zh_cn` text null')
  await knex.raw('alter table `action` add column `desc_en` text null')
  await knex.raw('alter table `action` add column `desc_zh_hk` text null')
  await knex.raw('alter table `action` add column `desc_zh_cn` text null')

  for (let action of actions) {
    action.name_en = action.name
    action.desc_en = action.desc
    delete action.name
    delete action.desc
    await knex('action').insert(action)
  }
  for (let action_perform of action_performs) {
    await knex('action_perform').insert(action_perform)
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable(`action`, table => table.dropColumn(`desc_zh_cn`))
  await knex.schema.alterTable(`action`, table => table.dropColumn(`desc_zh_hk`))
  await knex.schema.alterTable(`action`, table => table.dropColumn(`desc_en`))
  await knex.schema.alterTable(`action`, table => table.dropColumn(`name_zh_cn`))
  await knex.schema.alterTable(`action`, table => table.dropColumn(`name_zh_hk`))
  await knex.schema.alterTable(`action`, table => table.dropColumn(`name_en`))
  await knex.raw('alter table `action` add column `name` text null')
  await knex.raw('alter table `action` add column `desc` text null')
}
