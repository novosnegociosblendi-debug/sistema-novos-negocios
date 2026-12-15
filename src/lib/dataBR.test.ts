import { describe, it, expect } from 'vitest'
import { formatarDataBR, converterBRparaISO, obterHojeBR } from './utils'
import { parseExcelDate, processarEDeduplicarLinhas } from './parceirosImportadorParser'

describe('Formatação de Datas Brasileiras (formatarDataBR)', () => {
  it('converte string ISO YYYY-MM-DD para DD/MM/AAAA', () => {
    expect(formatarDataBR('2026-09-20')).toBe('20/09/2026')
    expect(formatarDataBR('2026-11-08')).toBe('08/11/2026')
    expect(formatarDataBR('2026-01-05')).toBe('05/01/2026')
  })

  it('converte string ISO com timestamp UTC/hora para DD/MM/AAAA', () => {
    expect(formatarDataBR('2026-09-20T14:30:00.000Z')).toBe('20/09/2026')
    expect(formatarDataBR('2026-09-20 18:00:00')).toBe('20/09/2026')
  })

  it('mantém strings que já estejam em DD/MM/AAAA com padding', () => {
    expect(formatarDataBR('20/09/2026')).toBe('20/09/2026')
    expect(formatarDataBR('8/11/2026')).toBe('08/11/2026')
  })

  it('interpreta formato D/M/AA com 2 dígitos de ano', () => {
    expect(formatarDataBR('8/11/26')).toBe('08/11/2026')
    expect(formatarDataBR('20/9/26')).toBe('20/09/2026')
  })

  it('retorna fallback quando nulo, vazio ou indefinido', () => {
    expect(formatarDataBR(null)).toBe('—')
    expect(formatarDataBR(undefined)).toBe('—')
    expect(formatarDataBR('')).toBe('—')
    expect(formatarDataBR('', 'Sem data')).toBe('Sem data')
  })
})

describe('Conversão BR para ISO (converterBRparaISO)', () => {
  it('converte DD/MM/AAAA para YYYY-MM-DD', () => {
    expect(converterBRparaISO('20/09/2026')).toBe('2026-09-20')
    expect(converterBRparaISO('08/11/2026')).toBe('2026-11-08')
  })

  it('converte D/M/AA para YYYY-MM-DD', () => {
    expect(converterBRparaISO('8/11/26')).toBe('2026-11-08')
    expect(converterBRparaISO('20/9/26')).toBe('2026-09-20')
  })

  it('mantém YYYY-MM-DD intacto', () => {
    expect(converterBRparaISO('2026-09-20')).toBe('2026-09-20')
  })
})

describe('Parser da Planilha de Parceiros (parseExcelDate)', () => {
  it('interpreta 8/11/26 estritamente como 8 de novembro de 2026 (brasileiro D/M/AA)', () => {
    const iso = parseExcelDate('8/11/26')
    expect(iso).toBe('2026-11-08')
    // E formatar de volta na UI deve resultar em 08/11/2026
    expect(formatarDataBR(iso)).toBe('08/11/2026')
  })

  it('interpreta 20/09/2026 como 2026-09-20', () => {
    expect(parseExcelDate('20/09/2026')).toBe('2026-09-20')
  })

  it('interpreta serial numérico do Excel corretamente', () => {
    // 46338 dias = 12/11/2026 ou similar
    const result = parseExcelDate(46338)
    expect(result).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('deduplica linhas e preserva data_ultimo_contato no formato ISO', () => {
    const rawRows = [
      {
        Nome: 'Carlos Corretor',
        Telefone: '(41) 99999-8888',
        'Data Contato': '8/11/26',
      },
    ]
    const mapping = {
      Nome: 'nome',
      Telefone: 'telefone',
      'Data Contato': 'data_ultimo_contato',
    }
    const res = processarEDeduplicarLinhas(rawRows, mapping)
    expect(res.registrosValidos.length).toBe(1)
    expect(res.registrosValidos[0].data_ultimo_contato).toBe('2026-11-08')
  })
})
