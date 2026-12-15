import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as XLSX from 'xlsx'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const projectRoot = path.resolve(__dirname, '..')

const excelPath = path.join(projectRoot, 'src/assets/relatrionovosnegcios31-08-2026-d87cc.xlsx')
const outputPath = path.join(projectRoot, 'src/lib/excel_headers.txt')

try {
  console.log(`Lendo arquivo: ${excelPath}`)
  const fileBuffer = fs.readFileSync(excelPath)

  const workbook = XLSX.read(fileBuffer, { type: 'buffer', cellDates: true })
  const sheetName = workbook.SheetNames[0]
  console.log(`Planilha encontrada: ${sheetName}`)

  const worksheet = workbook.Sheets[sheetName]
  const rows = XLSX.utils.sheet_to_json(worksheet, { defval: '', raw: false })
  console.log(`Total de linhas obtidas: ${rows.length}`)

  const headers = Object.keys(rows[0])
  const first3Rows = rows.slice(0, 3)

  let outputText = `=== INFORMAÇÕES DA PLANILHA ===\n`
  outputText += `Nome da Planilha: ${sheetName}\n`
  outputText += `Total de Linhas de Dados: ${rows.length}\n`
  outputText += `Total de Colunas (Cabeçalhos): ${headers.length}\n\n`

  outputText += `=== CABEÇALHOS EM ORDEM (${headers.length}) ===\n`
  headers.forEach((header, index) => {
    outputText += `[${index + 1}] ${header}\n`
  })

  outputText += `\n=== 3 PRIMEIRAS LINHAS DE DADOS ===\n`
  first3Rows.forEach((row, rowIndex) => {
    outputText += `\n--- LINHA ${rowIndex + 1} ---\n`
    outputText += JSON.stringify(row, null, 2) + '\n'
  })

  fs.writeFileSync(outputPath, outputText, 'utf-8')
  console.log(`Resultado gravado com sucesso em: ${outputPath}`)
} catch (error) {
  console.error('Erro ao processar Excel:', error)
  process.exit(1)
}
