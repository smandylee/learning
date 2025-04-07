import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  await knex.raw('alter table `action` add column `game_desc_en` text null')
  await knex.raw('alter table `action` add column `game_desc_zh_hk` text null')
  await knex.raw('alter table `action` add column `game_desc_zh_cn` text null')
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `action` drop column `game_desc_zh_cn`')
  await knex.raw('alter table `action` drop column `game_desc_zh_hk`')
  await knex.raw('alter table `action` drop column `game_desc_en`')
}
