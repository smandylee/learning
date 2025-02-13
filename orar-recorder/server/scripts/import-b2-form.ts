import { readFileSync, readdirSync } from 'fs'
import { from_csv, csv_to_json } from '@beenotung/tslib/csv'
import { db } from '../src/db'
import { proxy } from '../src/proxy'
import { float, object, string } from 'cast.ts'
import { find } from 'better-sqlite3-proxy'
import { startTimer } from '@beenotung/tslib/timer'

const csvFolderPath = 'res/b2-csv'

let valueParser = float({ min: 0 })

let rowParser = object({
  'Patient No.': string(),
  'Patient name': string(),
  'Gender': string(),
  'Date of birth': string(),
  'Scan date/time': string(),
  'Exam date/time': string(),
  'Note': string(),
  'Pressure filter': string(),
  'Area Right(mm2)': valueParser,
  'Area Left(mm2)': valueParser,
  'Area Total(mm2)': valueParser,
  'Ave. Right(MPa)': valueParser,
  'Ave. Left(MPa)': valueParser,
  'Ave. Total(MPa)': valueParser,
  'Max Right(MPa)': valueParser,
  'Max Left(MPa)': valueParser,
  'Max Total(MPa)': valueParser,
  'Force Right(N)': valueParser,
  'Force Left(N)': valueParser,
  'Force Total(N)': valueParser,
})

export function importCsvToDatabase() {
  const timer = startTimer('init')

  // Read all CSV files in the specified folder
  const files = readdirSync(csvFolderPath).filter(file => file.endsWith('.csv'))
  timer.setEstimateProgress(files.length)

  for (const file of files) {
    const csvFilePath = `${csvFolderPath}/${file}`

    // Read the CSV file
    const fileContent = readFileSync(csvFilePath).toString()

    // Parse the CSV content
    const records = csv_to_json(from_csv(fileContent))

    // Insert records into the database
    db.transaction(() => {
      for (const record of records) {
        let row = rowParser.parse(record)

        let sampler = find(proxy.sampler, { code: row['Patient No.'] })
        if (!sampler) {
          throw new Error(`unknown Patient No.: '${row['Patient No.']}'`)
        }
        let id = sampler.id!

        if (id in proxy.b2_form) continue

        proxy.b2_form[id] = {
          note: row['Note'],
          pressureFilter: row['Pressure filter'],
          areaRight: row['Area Right(mm2)'],
          areaLeft: row['Area Left(mm2)'],
          areaTotal: row['Area Total(mm2)'],
          aveRight: row['Ave. Right(MPa)'],
          aveLeft: row['Ave. Left(MPa)'],
          aveTotal: row['Ave. Total(MPa)'],
          maxRight: row['Max Right(MPa)'],
          maxLeft: row['Max Left(MPa)'],
          maxTotal: row['Max Total(MPa)'],
          forceRight: row['Force Right(N)'],
          forceLeft: row['Force Left(N)'],
          forceTotal: row['Force Total(N)'],
        }

        timer.tick()
      }
    })()

    timer.end()

    console.log(`CSV data from ${file} imported successfully.`)
  }
}

importCsvToDatabase()
