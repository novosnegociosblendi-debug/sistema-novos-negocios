import fs from 'node:fs'
import path from 'node:path'
import * as XLSX from 'xlsx'

const filePath = 'src/assets/relatorio-skipe-8f60f.xlsx'
if (!fs.existsSync(filePath)) {
  console.error('Arquivo não encontrado:', filePath)
  process.exit(1)
}

const fileBuf = fs.readFileSync(filePath)
const wb = XLSX.read(fileBuf, { type: 'buffer' })
console.log('SheetNames:', wb.SheetNames)

const sheetName = wb.Sheets['Sheet Report']
  ? 'Sheet Report'
  : wb.Sheets['Report']
    ? 'Report'
    : wb.SheetNames[0]

const sheet = wb.Sheets[sheetName]
const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' }) as Array<Record<string, unknown>>
console.log(`Lidas ${rows.length} linhas da aba "${sheetName}"`)

if (rows.length > 0) {
  console.log('Colunas primeira linha:', Object.keys(rows[0]))
  console.log('Primeira linha:', JSON.stringify(rows[0], null, 2))
}

const fases = new Set<string>()
for (const r of rows) {
  fases.add(String(r['Fase atual'] || '').trim())
}
console.log('Fases encontradas na planilha:', Array.from(fases))
