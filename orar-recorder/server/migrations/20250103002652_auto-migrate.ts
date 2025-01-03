import { Knex } from 'knex'

// prettier-ignore
export async function up(knex: Knex): Promise<void> {
  let s1Forms = await knex('s1_form').select('id', 'fruits', 'transportation')

  await knex.raw('alter table `s1_form` drop column `transportation`')
  await knex.raw('alter table `s1_form` drop column `fruits`')

  if (!(await knex.schema.hasTable('s1_fruit'))) {
    await knex.schema.createTable('s1_fruit', table => {
      table.increments('id')
      table.integer('s1_form_id').unsigned().notNullable().references('s1_form.id')
      table.specificType('order', 'real').notNullable()
      table.integer('word_id').unsigned().notNullable().references('word.id')
      table.timestamps(false, true)
    })
  }

  if (!(await knex.schema.hasTable('s1_transportation'))) {
    await knex.schema.createTable('s1_transportation', table => {
      table.increments('id')
      table.integer('s1_form_id').unsigned().notNullable().references('s1_form.id')
      table.specificType('order', 'real').notNullable()
      table.integer('word_id').unsigned().notNullable().references('word.id')
      table.timestamps(false, true)
    })
  }

  async function getWordId(content: string) {
    let row = await knex('word')
      .select('id')
      .where('content', content)
      .first()
    if (row) {
      return row.id
    }
    let rows = await knex('word').insert({ content }).returning('id')
    return rows[0].id
  }

  for (let s1Form of s1Forms) {
    let s1_form_id = s1Form.id
    let fruits = JSON.parse(s1Form.fruits)
    let transportation = JSON.parse(s1Form.transportation)

    let order = 0
    for (let fruit of fruits) {
      order++
      let word_id = await getWordId(fruit)
      await knex('s1_fruit').insert({ s1_form_id, order, word_id })
    }

    order = 0
    for (let transport of transportation) {
      order++
      let word_id = await getWordId(transport)
      await knex('s1_transportation').insert({ s1_form_id, order, word_id })
    }
  }
}

// prettier-ignore
export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table `s1_form` add column `fruits` json null')
  await knex.raw('alter table `s1_form` add column `transportation` json null')

  let s1Forms = await knex('s1_form').select('id')
  for (let s1Form of s1Forms) {
    let fruits = await knex('s1_fruit')
      .innerJoin('word', 's1_fruit.word_id', 'word.id')
      .select('word.content')
      .where('s1_form_id', s1Form.id)
      .orderBy('order', 'asc')
    let transportation = await knex('s1_transportation')
      .innerJoin('word', 's1_transportation.word_id', 'word.id')
      .select('word.content')
      .where('s1_form_id', s1Form.id)
      .orderBy('order', 'asc')
    await knex('s1_form')
      .where('id', s1Form.id)
      .update({
        fruits: JSON.stringify(fruits.map(fruit => fruit.content)),
        transportation: JSON.stringify(transportation.map(transport => transport.content)),
      })
  }

  await knex.schema.dropTableIfExists('s1_transportation')
  await knex.schema.dropTableIfExists('s1_fruit')
}
