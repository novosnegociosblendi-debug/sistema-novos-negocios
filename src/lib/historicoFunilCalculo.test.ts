import { describe, it, expect } from 'vitest'
import { mapearColunaHistoricoFunil, calcularHistoricoFunilMensal } from './historicoFunilCalculo'
import type { HistoricoFase, Terreno } from '@/types/terreno'

describe('historicoFunilCalculo', () => {
  describe('mapearColunaHistoricoFunil', () => {
    it('mapeia Recebimento para recebidos', () => {
      expect(mapearColunaHistoricoFunil('Recebimento')).toBe('recebidos')
      expect(mapearColunaHistoricoFunil('recebimento')).toBe('recebidos')
      expect(mapearColunaHistoricoFunil('1. Recebidos')).toBe('recebidos')
    })

    it('mapeia Qualificação e Pré-Qualificação para qualificados', () => {
      expect(mapearColunaHistoricoFunil('Qualificação')).toBe('qualificados')
      expect(mapearColunaHistoricoFunil('qualificacao')).toBe('qualificados')
      expect(mapearColunaHistoricoFunil('Pré-Qualificação')).toBe('qualificados')
      expect(mapearColunaHistoricoFunil('pre-qualificacao')).toBe('qualificados')
      expect(mapearColunaHistoricoFunil('2. Qualificados')).toBe('qualificados')
    })

    it('mapeia Estudo de Massa e Estudo de Implantação para estudo', () => {
      expect(mapearColunaHistoricoFunil('Estudo de Implantação')).toBe('estudo')
      expect(mapearColunaHistoricoFunil('Estudo de Massa')).toBe('estudo')
      expect(mapearColunaHistoricoFunil('estudo')).toBe('estudo')
      expect(mapearColunaHistoricoFunil('3. Estudo')).toBe('estudo')
    })

    it('mapeia Proposta para proposta', () => {
      expect(mapearColunaHistoricoFunil('Proposta')).toBe('proposta')
      expect(mapearColunaHistoricoFunil('proposta')).toBe('proposta')
      expect(mapearColunaHistoricoFunil('4. Proposta')).toBe('proposta')
    })

    it('mapeia Contrato e Negócio Fechado para contrato', () => {
      expect(mapearColunaHistoricoFunil('Contrato')).toBe('contrato')
      expect(mapearColunaHistoricoFunil('Negócio Fechado')).toBe('contrato')
      expect(mapearColunaHistoricoFunil('negocio fechado')).toBe('contrato')
      expect(mapearColunaHistoricoFunil('5. Contrato/Fechado')).toBe('contrato')
    })

    it('mapeia todas as variantes de descarte para descartados', () => {
      expect(mapearColunaHistoricoFunil('Descarte')).toBe('descartados')
      expect(mapearColunaHistoricoFunil('Descarte Pré-Qualificação')).toBe('descartados')
      expect(mapearColunaHistoricoFunil('Descarte Qualificação')).toBe('descartados')
      expect(mapearColunaHistoricoFunil('Descarte – Qualificação')).toBe('descartados')
      expect(mapearColunaHistoricoFunil('Descarte – Estudo de Implantação')).toBe('descartados')
      expect(mapearColunaHistoricoFunil('Descarte – Proposta')).toBe('descartados')
      expect(mapearColunaHistoricoFunil('Descarte – Contrato')).toBe('descartados')
      expect(mapearColunaHistoricoFunil('Descarte em Proposta')).toBe('descartados')
    })

    it('retorna null para valores vazios ou inválidos', () => {
      expect(mapearColunaHistoricoFunil('')).toBeNull()
      expect(mapearColunaHistoricoFunil(null)).toBeNull()
      expect(mapearColunaHistoricoFunil(undefined)).toBeNull()
      expect(mapearColunaHistoricoFunil('fase_desconhecida_xyz')).toBeNull()
    })
  })

  describe('calcularHistoricoFunilMensal', () => {
    it('conta terrenos criados pela data de criação em terrenos', () => {
      const mockTerrenos: Terreno[] = [
        {
          id: 't1',
          titulo: 'T1',
          fase: 'Contrato',
          created: '2026-07-10T10:00:00Z',
        } as Terreno,
        {
          id: 't2',
          titulo: 'T2',
          fase: 'Descarte',
          created: '2026-07-20T10:00:00Z',
        } as Terreno,
        {
          id: 't3',
          titulo: 'T3',
          fase: 'Recebimento',
          created: '2026-08-01T10:00:00Z',
        } as Terreno,
      ]

      const resultado = calcularHistoricoFunilMensal({
        anoRef: '2026',
        terrenos: mockTerrenos,
        historicoFases: [],
      })

      const julho = resultado.find((r) => r.chave === '07')
      const agosto = resultado.find((r) => r.chave === '08')

      expect(julho?.criadosTotal).toBe(2)
      expect(agosto?.criadosTotal).toBe(1)
    })

    it('um terreno movido para Qualificação em julho aparece na linha Julho na coluna 2. Qualificados mesmo que hoje esteja em outra fase', () => {
      const mockTerrenos: Terreno[] = [
        {
          id: 't1',
          titulo: 'T1',
          fase: 'Contrato', // fase atual é Contrato!
          created: '2026-01-10T10:00:00Z',
        } as Terreno,
      ]

      const mockHistorico: HistoricoFase[] = [
        {
          id: 'h1',
          terreno: 't1',
          fase_anterior: 'Recebimento',
          fase_nova: 'Qualificação',
          created: '2026-07-15T14:30:00Z',
        },
        {
          id: 'h2',
          terreno: 't1',
          fase_anterior: 'Qualificação',
          fase_nova: 'Proposta',
          created: '2026-08-10T14:30:00Z',
        },
        {
          id: 'h3',
          terreno: 't1',
          fase_anterior: 'Proposta',
          fase_nova: 'Contrato',
          created: '2026-09-05T14:30:00Z',
        },
      ]

      const resultado = calcularHistoricoFunilMensal({
        anoRef: '2026',
        terrenos: mockTerrenos,
        historicoFases: mockHistorico,
      })

      const janeiro = resultado.find((r) => r.chave === '01')
      const julho = resultado.find((r) => r.chave === '07')
      const agosto = resultado.find((r) => r.chave === '08')
      const setembro = resultado.find((r) => r.chave === '09')

      expect(janeiro?.criadosTotal).toBe(1)
      expect(janeiro?.qualificados).toBe(0)

      expect(julho?.criadosTotal).toBe(0)
      expect(julho?.qualificados).toBe(1)

      expect(agosto?.proposta).toBe(1)
      expect(setembro?.contrato).toBe(1)
    })

    it('um terreno que passou duas vezes pela mesma fase conta nas duas passagens', () => {
      const mockHistorico: HistoricoFase[] = [
        {
          id: 'h1',
          terreno: 't1',
          fase_anterior: 'Recebimento',
          fase_nova: 'Qualificação',
          created: '2026-05-02T10:00:00Z',
        },
        {
          id: 'h2',
          terreno: 't1',
          fase_anterior: 'Qualificação',
          fase_nova: 'Descarte – Qualificação',
          created: '2026-05-10T10:00:00Z',
        },
        {
          id: 'h3',
          terreno: 't1',
          fase_anterior: 'Descarte',
          fase_nova: 'Qualificação', // reciclado e reenviado
          created: '2026-05-20T10:00:00Z',
        },
      ]

      const resultado = calcularHistoricoFunilMensal({
        anoRef: '2026',
        terrenos: [],
        historicoFases: mockHistorico,
      })

      const maio = resultado.find((r) => r.chave === '05')
      expect(maio?.qualificados).toBe(2)
      expect(maio?.descartados).toBe(1)
    })

    it('totais do ano batem com o número de registros em historico_fases do ano por fase', () => {
      const mockHistorico: HistoricoFase[] = [
        {
          id: 'h1',
          fase_anterior: '',
          fase_nova: 'Recebimento',
          created: '2026-01-05T10:00:00Z',
        },
        {
          id: 'h2',
          fase_anterior: '',
          fase_nova: 'Qualificação',
          created: '2026-02-05T10:00:00Z',
        },
        {
          id: 'h3',
          fase_anterior: '',
          fase_nova: 'Estudo de Implantação',
          created: '2026-03-05T10:00:00Z',
        },
        {
          id: 'h4',
          fase_anterior: '',
          fase_nova: 'Estudo de Massa',
          created: '2026-03-15T10:00:00Z',
        },
        {
          id: 'h5',
          fase_anterior: '',
          fase_nova: 'Proposta',
          created: '2026-04-05T10:00:00Z',
        },
        {
          id: 'h6',
          fase_anterior: '',
          fase_nova: 'Contrato',
          created: '2026-05-05T10:00:00Z',
        },
        {
          id: 'h7',
          fase_anterior: '',
          fase_nova: 'Negócio Fechado',
          created: '2026-06-05T10:00:00Z',
        },
        {
          id: 'h8',
          fase_anterior: '',
          fase_nova: 'Descarte – Proposta',
          created: '2026-07-05T10:00:00Z',
        },
        // Registro de 2025 não entra em 2026
        {
          id: 'h9',
          fase_anterior: '',
          fase_nova: 'Qualificação',
          created: '2025-12-05T10:00:00Z',
        },
      ]

      const resultado = calcularHistoricoFunilMensal({
        anoRef: '2026',
        terrenos: [],
        historicoFases: mockHistorico,
      })

      const totais = resultado.reduce(
        (acc, m) => ({
          recebidos: acc.recebidos + m.recebidos,
          qualificados: acc.qualificados + m.qualificados,
          estudo: acc.estudo + m.estudo,
          proposta: acc.proposta + m.proposta,
          contrato: acc.contrato + m.contrato,
          descartados: acc.descartados + m.descartados,
        }),
        {
          recebidos: 0,
          qualificados: 0,
          estudo: 0,
          proposta: 0,
          contrato: 0,
          descartados: 0,
        },
      )

      expect(totais.recebidos).toBe(1)
      expect(totais.qualificados).toBe(1)
      expect(totais.estudo).toBe(2)
      expect(totais.proposta).toBe(1)
      expect(totais.contrato).toBe(2)
      expect(totais.descartados).toBe(1)
    })
  })
})
