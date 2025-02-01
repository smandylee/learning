import { readFileSync, readdirSync } from 'fs'
import { parse } from 'csv-parse/sync'
import { db } from '../db'
import { proxy } from '../proxy'

const csvFolderPath = './src/import/csv-files'

export function importCsvToDatabase() {
  // Read all CSV files in the specified folder
  const files = readdirSync(csvFolderPath).filter(file => file.endsWith('.csv'))

  for (const file of files) {
    const csvFilePath = `${csvFolderPath}/${file}`

    // Read the CSV file
    const fileContent = readFileSync(csvFilePath)

    // Parse the CSV content
    const records = parse(fileContent, {
      columns: true,
      skip_empty_lines: true,
    })

    // Insert records into the database
    db.transaction(() => {
      for (const record of records) {
        // Adjust the destructuring based on your CSV structure
        const {
          'Patient No.': id,
          'Patient name': patientName,
          'Gender': gender,
          'Date of birth': dateOfBirth,
          'Scan date/time': scanDateTime,
          'Exam date/time': examDateTime,
          'Note': note,
          'Pressure filter': pressureFilter,
          'Area Right(mm2)': areaRight,
          'Area Left(mm2)': areaLeft,
          'Area Total(mm2)': areaTotal,
          'Ave. Right(MPa)': aveRight,
          'Ave. Left(MPa)': aveLeft,
          'Ave. Total(MPa)': aveTotal,
          'Max Right(MPa)': maxRight,
          'Max Left(MPa)': maxLeft,
          'Max Total(MPa)': maxTotal,
          'Force Right(N)': forceRight,
          'Force Left(N)': forceLeft,
          'Force Total(N)': forceTotal,
        } = record

        proxy.sampler_data.push({
          id: parseInt(id),
          patientName,
          gender,
          dateOfBirth,
          scanDateTime,
          examDateTime,
          note,
          pressureFilter,
          areaRight: parseFloat(areaRight),
          areaLeft: parseFloat(areaLeft),
          areaTotal: parseFloat(areaTotal),
          aveRight: parseFloat(aveRight),
          aveLeft: parseFloat(aveLeft),
          aveTotal: parseFloat(aveTotal),
          maxRight: parseFloat(maxRight),
          maxLeft: parseFloat(maxLeft),
          maxTotal: parseFloat(maxTotal),
          forceRight: parseFloat(forceRight),
          forceLeft: parseFloat(forceLeft),
          forceTotal: parseFloat(forceTotal),
        })
      }
    })()

    console.log(`CSV data from ${file} imported successfully.`)
  }
}

importCsvToDatabase()
