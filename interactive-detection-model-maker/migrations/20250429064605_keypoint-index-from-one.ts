import type { Knex } from 'knex'

// change keypoint index to start from 1
export async function up(knex: Knex): Promise<void> {
  await knex.raw(/* sql */ `
update keypoint
set "index" = "index" + 1
where bounding_box_id in (
  select bounding_box_id from keypoint
  where "index" = 0
)
`)
}

// change keypoint index to start from 0
export async function down(knex: Knex): Promise<void> {
  await knex.raw(/* sql */ `
update keypoint
set "index" = "index" - 1
`)
}
