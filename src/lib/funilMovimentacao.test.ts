import { describe, expect, it } from 'vitest'
import { calcularFunilMovimentacao, etapaDaFase, periodoOuMesAtual } from './funilMovimentacao'
import type { HistoricoFase, Terreno } from '@/types/terreno'

const t = (id: string, fase: string, created: string) =>
  ({ id, fase, created, data_cadastro: '', titulo: id }) as Terreno
const h = (terreno: string, de: string, para: string, created: string) =>
  ({ id: terreno + para, terreno, fase_anterior: de, fase_nova: para, created }) as HistoricoFase

const DEZ = { anos: ['2026'], meses: ['12'] }

describe('funil de movimentação do período', () => {
  it('mapeia fases para etapas', () => {
    expect(etapaDaFase('Descarte – Proposta')).toBe('Descartados')
    expect(etapaDaFase('Estudo de Massa')).toBe('Estudo de Implantação')
    expect(etapaDaFase('Proposta')).toBe('Proposta')
    expect(etapaDaFase('')).toBeNull()
  })

  it('separa novos, avançados e retornados', () => {
    const terrenos = [
      t('novo', 'Pré-Qualificação', '2026-12-05 12:00:00.000Z'), // cadastrado em dez e já andou
      t('antigo', 'Proposta', '2026-06-01 12:00:00.000Z'), // existia e avançou
      t('volta', 'Qualificação', '2026-05-01 12:00:00.000Z'), // recuperado do descarte
      t('importado', 'Recebimento', '2026-12-10 12:00:00.000Z'), // novo sem histórico
      t('fora', 'Contrato', '2026-01-01 12:00:00.000Z'), // movimentado em novembro
    ]
    const historicos = [
      h('novo', '', 'Recebimento', '2026-12-05 12:00:00.000Z'),
      h('novo', 'Recebimento', 'Pré-Qualificação', '2026-12-06 12:00:00.000Z'),
      h('antigo', 'Qualificação', 'Proposta', '2026-12-08 12:00:00.000Z'),
      h('volta', 'Descarte em Proposta', 'Qualificação', '2026-12-09 12:00:00.000Z'),
      h('fora', 'Proposta', 'Contrato', '2026-11-20 12:00:00.000Z'),
    ]
    const r = calcularFunilMovimentacao(terrenos, historicos, DEZ)
    const etapa = (nome: string) => r.etapas.find((e) => e.etapa === nome)!

    expect(etapa('Recebimento')).toMatchObject({ novos: 2, avancaram: 0, total: 2 })
    expect(r.novosSemHistorico).toBe(1)
    expect(etapa('Pré-Qualificação')).toMatchObject({ novos: 1, total: 1 })
    expect(etapa('Proposta')).toMatchObject({ avancaram: 1, total: 1 })
    expect(etapa('Qualificação')).toMatchObject({ retornaram: 1, total: 1 })
    expect(etapa('Contrato').total).toBe(0)
    expect(r.totalNovos).toBe(2)
    expect(r.totalAvancaram).toBe(1)
    expect(r.totalRetornaram).toBe(1)
    expect(r.movimentacoesNoPeriodo).toBe(4)
  })

  it('descarte no período conta em Descartados', () => {
    const r = calcularFunilMovimentacao(
      [t('d', 'Descarte Contrato', '2026-03-01 12:00:00.000Z')],
      [h('d', 'Contrato', 'Descarte Contrato', '2026-12-02 12:00:00.000Z')],
      DEZ,
    )
    expect(r.totalDescartados).toBe(1)
    expect(r.totalAvancaram).toBe(0)
  })

  it('usa o fuso de Brasília para o mês (01/01 02:00 UTC ainda é dezembro)', () => {
    const r = calcularFunilMovimentacao(
      [t('x', 'Proposta', '2026-01-01 12:00:00.000Z')],
      [h('x', 'Qualificação', 'Proposta', '2027-01-01 02:00:00.000Z')],
      DEZ,
    )
    expect(r.totalAvancaram).toBe(1)
  })

  it('cadastrado sem histórico entra em Recebimento, não na fase atual', () => {
    const r = calcularFunilMovimentacao(
      [t('velho', 'Descarte Contrato', '2025-04-01 12:00:00.000Z')],
      [],
      {
        anos: ['2025'],
        meses: [],
      },
    )
    expect(r.etapas.find((e) => e.etapa === 'Recebimento')!.novos).toBe(1)
    expect(r.totalDescartados).toBe(0)
    expect(r.novosSemHistorico).toBe(1)
  })

  it('a partir de Pré-Qualificação: Recebimento e descarte vindo de Recebimento não contam', () => {
    const terrenos = [
      t('a', 'Recebimento', '2026-12-01 12:00:00.000Z'), // novo, só em Recebimento
      t('b', 'Pré-Qualificação', '2026-12-01 12:00:00.000Z'), // novo que chegou na Pré-Q
      t('c', 'Descarte Pré-qualificação', '2026-05-01 12:00:00.000Z'), // descartado direto do Recebimento
      t('d', 'Descarte em Proposta', '2026-05-01 12:00:00.000Z'), // descartado da Proposta
      t('e', 'Qualificação', '2026-05-01 12:00:00.000Z'), // antigo que avançou
      t('f', 'Recebimento', '2026-12-03 12:00:00.000Z'), // novo sem histórico
    ]
    const historicos = [
      h('a', '', 'Recebimento', '2026-12-01 12:00:00.000Z'),
      h('b', '', 'Recebimento', '2026-12-01 12:00:00.000Z'),
      h('b', 'Recebimento', 'Pré-Qualificação', '2026-12-02 12:00:00.000Z'),
      h('c', 'Recebimento', 'Descarte Pré-qualificação', '2026-12-04 12:00:00.000Z'),
      h('d', 'Proposta', 'Descarte em Proposta', '2026-12-05 12:00:00.000Z'),
      h('e', 'Pré-Qualificação', 'Qualificação', '2026-12-06 12:00:00.000Z'),
    ]
    const r = calcularFunilMovimentacao(terrenos, historicos, DEZ, 'Pré-Qualificação')
    expect(r.etapas.map((e) => e.etapa)[0]).toBe('Pré-Qualificação')
    expect(r.etapas.some((e) => e.etapa === 'Recebimento')).toBe(false)
    expect(r.totalNovos).toBe(1) // só o "b"
    expect(r.totalAvancaram).toBe(1) // "e"
    expect(r.totalDescartados).toBe(1) // só o "d"
    expect(r.movimentacoesNoPeriodo).toBe(3)
    expect(r.novosSemHistorico).toBe(1) // "f" (avisado, mas fora da conta)
  })

  it('sem período escolhido usa o mês atual', () => {
    expect(periodoOuMesAtual({ anos: [], meses: [] }, new Date('2026-12-15T15:00:00Z'))).toEqual(
      DEZ,
    )
    expect(periodoOuMesAtual({ anos: ['2025'], meses: [] })).toEqual({ anos: ['2025'], meses: [] })
  })
})
