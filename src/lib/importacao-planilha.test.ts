import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import * as XLSX from 'xlsx'
import PocketBase from 'pocketbase'
import { executarCorrecao } from '../../scripts/corrigir-dados-skipe.mjs'

describe('Execução da carga do arquivo Excel na coleção terrenos', () => {
  it('deve executar a correção dos dados já gravados na coleção terrenos', async () => {
    const res = await executarCorrecao()
    expect(res).toBeDefined()
    expect(res.totalUpdated).toBeGreaterThan(0)
    console.log('[TEST] Resultado da correção:', res)
  }, 120000)

  it('deve ler o arquivo excel em runtime e importar 1786 registros via rota em lote', async () => {
    const filePath = fs.existsSync('src/assets/relatorio-skipe-9b38e.xlsx')
      ? 'src/assets/relatorio-skipe-9b38e.xlsx'
      : 'src/assets/relatorio-skipe-8f60f.xlsx'
    expect(fs.existsSync(filePath)).toBe(true)

    const fileBuf = fs.readFileSync(filePath)
    const wb = XLSX.read(fileBuf, { type: 'buffer' })
    const sheetName = wb.Sheets['Report'] ? 'Report' : wb.SheetNames[0]
    const sheet = wb.Sheets[sheetName]
    const rawRows = XLSX.utils.sheet_to_json(sheet, { defval: '' }) as Array<
      Record<string, unknown>
    >

    console.log(`Linhas lidas da planilha (${sheetName}):`, rawRows.length)
    expect(rawRows.length).toBe(1786)

    // Helper para converter data
    function formatarDataCriadoEm(valor: unknown): string {
      if (!valor) return ''
      const str = String(valor).trim()
      if (!str) return ''

      // Se vier em formato ISO / AAAA-MM-DD
      const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/)
      if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`

      // Se vier em formato DD/MM/AAAA
      const brMatch = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/)
      if (brMatch) {
        const dia = brMatch[1].padStart(2, '0')
        const mes = brMatch[2].padStart(2, '0')
        const ano = brMatch[3]
        return `${ano}-${mes}-${dia}`
      }

      // Se vier em formato "Thu Oct 06 2022 17:04:18 GMT+0000 (...)" ou parseável por Date
      const d = new Date(str)
      if (!isNaN(d.getTime())) {
        const ano = d.getUTCFullYear()
        const mes = String(d.getUTCMonth() + 1).padStart(2, '0')
        const dia = String(d.getUTCDate()).padStart(2, '0')
        return `${ano}-${mes}-${dia}`
      }

      return ''
    }

    // Helper para sanitizar condição de negociação
    const CONDICOES_PERMITIDAS = [
      'Aceita Permuta Financeira',
      'Aceita Permuta Física no Local',
      'Não aceita permuta',
      'Exigência de Entrada',
      'Outro',
    ]

    function sanitizarCondicaoNegociacao(valor: unknown): string[] {
      if (!valor) return []
      const partes = String(valor)
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean)
      const resultado: string[] = []
      for (const p of partes) {
        const match = CONDICOES_PERMITIDAS.find((c) => c.toLowerCase() === p.toLowerCase())
        if (match && !resultado.includes(match)) {
          resultado.push(match)
        } else if (!match && p && !resultado.includes('Outro')) {
          resultado.push('Outro')
        }
      }
      return resultado
    }

    // Helper de área total segundo regra validada pelo usuário:
    // - Ponto seguido de EXATAMENTE 3 dígitos e nada depois = separador de milhar -> remover o ponto ("7.094" -> 7094; "11.071" -> 11071; "1.234.567" -> 1234567).
    // - Qualquer outro caso com ponto = decimal ("23555.59" -> 23555.59; "4035.83" -> 4035.83; "10.5" -> 10.5).
    // - Número puro sem ponto fica como está ("173337" -> 173337).
    // - Vírgula como decimal também deve ser tratada ("4035,83" -> 4035.83).
    function parseAreaTotal(valor: unknown): number {
      if (valor === undefined || valor === null || valor === '') return 0
      if (typeof valor === 'number') return isNaN(valor) ? 0 : valor
      const str = String(valor).trim()
      if (!str) return 0

      let cleaned = str
        .replace(/[\u00A0\u1680\u180e\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\s]/g, '')
        .replace(/m²/gi, '')
        .replace(/m2/gi, '')
        .trim()

      if (!cleaned || /^[-–—]+$/.test(cleaned)) return 0

      if (cleaned.includes('.') && cleaned.includes(',')) {
        const lastDot = cleaned.lastIndexOf('.')
        const lastComma = cleaned.lastIndexOf(',')
        if (lastComma > lastDot) {
          cleaned = cleaned.replace(/\./g, '').replace(',', '.')
        } else {
          cleaned = cleaned.replace(/,/g, '')
        }
        const num = parseFloat(cleaned)
        return isNaN(num) ? 0 : num
      }

      if (cleaned.includes(',')) {
        if (/^-?\d{1,3}(,\d{3})+$/.test(cleaned)) {
          cleaned = cleaned.replace(/,/g, '')
        } else {
          cleaned = cleaned.replace(',', '.')
        }
        const num = parseFloat(cleaned)
        return isNaN(num) ? 0 : num
      }

      if (cleaned.includes('.')) {
        if (/^-?\d{1,3}(\.\d{3})+$/.test(cleaned)) {
          cleaned = cleaned.replace(/\./g, '')
          const num = parseFloat(cleaned)
          return isNaN(num) ? 0 : num
        }
        if (/^-?\d+\.\d{3}$/.test(cleaned)) {
          cleaned = cleaned.replace('.', '')
          const num = parseFloat(cleaned)
          return isNaN(num) ? 0 : num
        }
        const num = parseFloat(cleaned)
        return isNaN(num) ? 0 : num
      }

      const num = parseFloat(cleaned)
      return isNaN(num) ? 0 : num
    }

    // Helper de valor do terreno
    function parseValorTerreno(valor: unknown): number {
      if (valor === undefined || valor === null || valor === '') return 0
      if (typeof valor === 'number') return valor
      let s = String(valor).trim()
      if (!s) return 0
      s = s.replace(',', '.')
      const num = parseFloat(s)
      return isNaN(num) ? 0 : num
    }

    // Mapear cada linha conforme as regras estritas
    const recordsParaGravar = rawRows.map((row, idx) => {
      const endereco = String(row['Endereço Completo'] || '').trim() || 'Endereço não informado'
      const faseOriginal = String(row['Fase atual'] || '').trim()
      const criadoEmStr = formatarDataCriadoEm(row['Criado em'])
      const areaVal = parseAreaTotal(row['Área Total (m²)'])
      const corretorNome = String(row['Nome completo do corretor'] || '').trim()
      const empresa = String(row['Empresa'] || '').trim()
      const cidade = String(row['Cidade'] || '').trim()
      const motivoDescartePlanilha = String(row['Motivo para descarte'] || '').trim()
      const email = String(row['E-mail'] || '').trim()
      const telefone = String(row['Telefone / Celular do parceiro'] || '').trim()
      const valorTerreno = parseValorTerreno(row['Valor do Terreno'])

      // Regra de fases e descartes
      let faseFinal = faseOriginal
      let faseOrigemDescarte = ''
      let motivoDescarteFinal = motivoDescartePlanilha
      let descartadoEm = ''
      let qualificacaoResultado = ''

      if (
        faseOriginal.startsWith('Descarte') ||
        faseOriginal.toLowerCase().startsWith('descarte')
      ) {
        faseFinal = 'Descarte'
        faseOrigemDescarte = faseOriginal
        descartadoEm = criadoEmStr || new Date().toISOString().slice(0, 10)
        qualificacaoResultado = 'Desqualificado'
      } else if (faseOriginal === 'Desenvolvimento de Proposta') {
        faseFinal = 'Proposta'
      }

      const condicoes = sanitizarCondicaoNegociacao(row['Condição de Negociação'])

      const record: Record<string, unknown> = {
        titulo: endereco,
        endereco: endereco,
        fase: faseFinal || 'Recebimento',
        corretor_nome: corretorNome,
        corretor_empresa: empresa,
        cidade: cidade,
        area_m2: areaVal,
        preco: valorTerreno,
        origem_lead: 'Planilha Report',
        area_parana: true,
        estado: 'PR',
      }

      if (criadoEmStr) {
        // Gravar no formato AAAA-MM-DD com hora UTC fixa
        record.created = `${criadoEmStr} 12:00:00.000Z`
      }

      if (faseOrigemDescarte) record.fase_origem_descarte = faseOrigemDescarte
      if (motivoDescarteFinal) record.motivo_descarte = motivoDescarteFinal
      if (descartadoEm) {
        record.descartado_em = descartadoEm
        record.data_descarte = descartadoEm
      }
      if (qualificacaoResultado) record.qualificacao_resultado = qualificacaoResultado

      if (condicoes.length > 0) {
        record.condicao_negociacao = condicoes
      }

      if (telefone) record.telefone = telefone

      // Email só se for válido
      if (email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        record.corretor_email = email
      }

      return record
    })

    console.log('Total de registros processados:', recordsParaGravar.length)
    expect(recordsParaGravar.length).toBe(1786)

    // Enviar para o backend em chunks via a rota criada
    const pbUrl = 'https://gestao-de-terrenos-b8d2a.shrd03.internal.goskip.dev'
    const chunkSize = 200
    let totalInseridos = 0

    for (let i = 0; i < recordsParaGravar.length; i += chunkSize) {
      const chunk = recordsParaGravar.slice(i, i + chunkSize)
      const cleanBefore = i === 0 // Limpa antes do primeiro chunk

      const res = await fetch(`${pbUrl}/backend/v1/importar-lote-terrenos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cleanBefore,
          mode: 'sql',
          deduplicate: true,
          records: chunk,
        }),
      })

      if (!res.ok) {
        const text = await res.text()
        throw new Error(`Falha no chunk ${i / chunkSize}: ${res.status} - ${text}`)
      }

      const data = await res.json()
      expect(data.success).toBe(true)
      totalInseridos += data.inserted
      console.log(
        `Chunk ${i / chunkSize + 1}: inseridos ${data.inserted} (total acumulado: ${totalInseridos})`,
      )
    }

    expect(totalInseridos).toBe(1786)

    // Reconciliar parceiros
    const recRes = await fetch(`${pbUrl}/backend/v1/reconciliar-parceiros-terrenos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    })
    const recData = await recRes.json()
    console.log('Parceiros reconciliados:', recData)
  })

  describe('Casos específicos de normalização de Área Total (m²)', () => {
    function parseAreaTotal(valor: unknown): number {
      if (valor === undefined || valor === null || valor === '') return 0
      if (typeof valor === 'number') return isNaN(valor) ? 0 : valor
      const str = String(valor).trim()
      if (!str) return 0

      let cleaned = str
        .replace(/[\u00A0\u1680\u180e\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\s]/g, '')
        .replace(/m²/gi, '')
        .replace(/m2/gi, '')
        .trim()

      if (!cleaned || /^[-–—]+$/.test(cleaned)) return 0

      if (cleaned.includes('.') && cleaned.includes(',')) {
        const lastDot = cleaned.lastIndexOf('.')
        const lastComma = cleaned.lastIndexOf(',')
        if (lastComma > lastDot) {
          cleaned = cleaned.replace(/\./g, '').replace(',', '.')
        } else {
          cleaned = cleaned.replace(/,/g, '')
        }
        const num = parseFloat(cleaned)
        return isNaN(num) ? 0 : num
      }

      if (cleaned.includes(',')) {
        if (/^-?\d{1,3}(,\d{3})+$/.test(cleaned)) {
          cleaned = cleaned.replace(/,/g, '')
        } else {
          cleaned = cleaned.replace(',', '.')
        }
        const num = parseFloat(cleaned)
        return isNaN(num) ? 0 : num
      }

      if (cleaned.includes('.')) {
        if (/^-?\d{1,3}(\.\d{3})+$/.test(cleaned)) {
          cleaned = cleaned.replace(/\./g, '')
          const num = parseFloat(cleaned)
          return isNaN(num) ? 0 : num
        }
        if (/^-?\d+\.\d{3}$/.test(cleaned)) {
          cleaned = cleaned.replace('.', '')
          const num = parseFloat(cleaned)
          return isNaN(num) ? 0 : num
        }
        const num = parseFloat(cleaned)
        return isNaN(num) ? 0 : num
      }

      const num = parseFloat(cleaned)
      return isNaN(num) ? 0 : num
    }

    it('ponto seguido de EXATAMENTE 3 dígitos e nada depois = separador de milhar -> remover o ponto', () => {
      expect(parseAreaTotal('7.094')).toBe(7094)
      expect(parseAreaTotal('11.071')).toBe(11071)
      expect(parseAreaTotal('1.234.567')).toBe(1234567)
    })

    it('qualquer outro caso com ponto = decimal', () => {
      expect(parseAreaTotal('23555.59')).toBe(23555.59)
      expect(parseAreaTotal('4035.83')).toBe(4035.83)
      expect(parseAreaTotal('10.5')).toBe(10.5)
    })

    it('número puro sem ponto fica como está', () => {
      expect(parseAreaTotal('173337')).toBe(173337)
      expect(parseAreaTotal(173337)).toBe(173337)
    })

    it('vírgula como decimal também deve ser tratada', () => {
      expect(parseAreaTotal('4035,83')).toBe(4035.83)
      expect(parseAreaTotal('10,5')).toBe(10.5)
    })
  })
})
