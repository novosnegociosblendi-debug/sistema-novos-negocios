import { describe, expect, it } from 'vitest'
import * as XLSX from 'xlsx'
import { diferenca, INDICADORES, lerViabilidade } from './viabilidadeExcel'

/** Planilha fictícia no layout do modelo de viabilidade da Blendi */
function planilha(
  margem: number,
  custoObra: number,
  deslocarLinhas = 0,
  pavimentacao?: number,
): ArrayBuffer {
  const resumo: (string | number | Date | null)[][] = []
  const pos = (l: number, b: string, c: number | string | Date) => {
    resumo[l + deslocarLinhas] = [null, b, c]
  }
  resumo[0] = [null, null, 'VIABILIDADE FINANCEIRA - EXEMPLO']
  // 05/10/2026 como número de série do Excel
  pos(3, 'Data da Viabilidade:', (Date.UTC(2026, 9, 5) - Date.UTC(1899, 11, 30)) / 86400000)
  pos(6, 'Nº de unidades:', 240)
  pos(7, 'Tipologia:', 'Exemplo')
  pos(10, 'Ticket Médio:', 230000)
  pos(18, 'Custo Construção (R$/m²):', 2400)
  pos(27, 'TOTAL Custo Terreno (% VGV):', 0.12)
  resumo[31 + deslocarLinhas] = [null, null, 'Margem', 'Lucro', null, 'Exp. Máx.']
  resumo[32 + deslocarLinhas] = [null, null, margem, 4968000, null, -5000000]
  const info: (string | number | null)[][] = []
  info[5] = [null, null, null, null, 'VGV', 55200000]
  info[15] = [null, null, null, null, 'Custo Obra', -custoObra, -custoObra / 55200000]
  info[20] = [null, null, null, null, 'Infra não incidente', -350000, -0.006]
  if (pavimentacao !== undefined)
    info[19] = [null, null, null, null, 'Pavimentação e/ou EDG', -pavimentacao, -0.002]
  info[26] = [null, null, null, null, 'Margem Bruta', 16560000, 0.3]
  info[38] = [null, null, null, null, 'Lucro Líquido', 4968000, margem]
  info[72] = [null, 'Valor Total Terreno', 6624000]
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(resumo), 'RESUMO')
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(info), '0. Informações')
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
}

describe('lerViabilidade', () => {
  it('lê os indicadores pelos rótulos', () => {
    const r = lerViabilidade(planilha(0.09, 26000000))
    expect(r.dataViabilidade).toBe('2026-10-05')
    expect(r.valores.unidades).toBe(240)
    expect(r.valores.margem_liquida).toBe(0.09)
    expect(r.valores.vgv).toBe(55200000)
    expect(r.valores.custo_obra).toBe(26000000) // negativo na planilha → absoluto
    expect(r.valores.exposicao_maxima).toBe(5000000)
    expect(r.valores.valor_total_terreno).toBe(6624000)
  })

  it('continua achando os valores quando o modelo ganha linhas', () => {
    const r = lerViabilidade(planilha(0.084, 29500000, 3))
    expect(r.valores.unidades).toBe(240)
    expect(r.valores.margem_liquida).toBe(0.084)
  })

  it('infra não incidente e pavimentação são opcionais', () => {
    const sem = lerViabilidade(planilha(0.09, 26000000))
    expect(sem.valores.infra_nao_incidente).toBe(350000)
    expect(sem.valores.pavimentacao).toBeNull()
    expect(sem.faltando).not.toContain('Pavimentação e/ou EDG')
    const com = lerViabilidade(planilha(0.09, 26000000, 0, 120000))
    expect(com.valores.pavimentacao).toBe(120000)
  })

  it('recusa planilha fora do modelo', () => {
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['x']]), 'Plan1')
    const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
    expect(() => lerViabilidade(buf)).toThrow(/RESUMO/)
  })
})

describe('diferenca', () => {
  const ind = (chave: string) => INDICADORES.find((i) => i.chave === chave)!
  it('margem menor = perdemos (p.p.)', () => {
    const d = diferenca(0.09, 0.084, ind('margem_liquida'))!
    expect(d.favoravel).toBe(false)
    expect(d.texto).toBe('−0,6 p.p.')
  })
  it('custo de obra maior = desfavorável', () => {
    const d = diferenca(26000000, 29500000, ind('custo_obra'))!
    expect(d.favoravel).toBe(false)
    expect(d.sobe).toBe(true)
  })
  it('unidades não tem juízo', () => {
    expect(diferenca(240, 256, ind('unidades'))!.favoravel).toBeNull()
  })
})
