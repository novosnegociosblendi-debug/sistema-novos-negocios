import * as XLSX from 'xlsx'
import fs from 'fs'

const buffer = fs.readFileSync('src/assets/relatorio-skipe-6d63e.xlsx')
const wb = XLSX.read(buffer, { type: 'buffer' })
console.log('Sheet names:', wb.SheetNames)

for (const name of wb.SheetNames) {
  const ws = wb.Sheets[name]
  const rows = XLSX.utils.sheet_to_json(ws)
  console.log(`Sheet "${name}" rows:`, rows.length)
  if (rows.length > 0) {
    console.log(`Sheet "${name}" sample headers:`, Object.keys(rows[0]))
    console.log(`Sheet "${name}" sample row 0:`, rows[0])
  }
}
