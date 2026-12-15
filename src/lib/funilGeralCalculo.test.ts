import { describe, it, expect } from 'vitest'
import {
  calcularFunilGeralHistorico,
  mapearFaseParaEtapaFunilGeral,
  limitarTaxaPercentual,
} from './funilGeralCalculo'
import type { Terreno, HistoricoFase } from '@/types/terreno'

describe('funilGeralCalculo', () => {
  it('mapeia corretamente as fases para as etapas do Funil Geral', () => {
    expect(mapearFaseParaEtapaFunilGeral('Recebimento')).toBe('Recebidos')
    expect(mapearFaseParaEtapaFunilGeral('Qualificação')).toBe('Qualificados')
    expect(mapearFaseParaEtapaFunilGeral('Pré-Qualificação')).toBe('Qualificados')
    expect(mapearFaseParaEtapaFunilGeral('Estudo de Implantação')).toBe('Estudo')
    expect(mapearFaseParaEtapaFunilGeral('Estudo de Massa')).toBe('Estudo')
    expect(mapearFaseParaEtapaFunilGeral('Proposta')).toBe('Proposta')
    expect(mapearFaseParaEtapaFunilGeral('Contrato')).toBe('Contrato')
    expect(mapearFaseParaEtapaFunilGeral('Negócio Fechado')).toBe('Contrato')
    expect(mapearFaseParaEtapaFunilGeral('Descarte')).toBe('Descartados')
    expect(mapearFaseParaEtapaFunilGeral('Descarte – Proposta')).toBe('Descartados')
    expect(mapearFaseParaEtapaFunilGeral('Descarte Qualificação')).toBe('Descartados')
  })

  it('limita percentuais estritamente entre 0 e 100', () => {
    expect(limitarTaxaPercentual(-5)).toBe(0)
    expect(limitarTaxaPercentual(0)).toBe(0)
    expect(limitarTaxaPercentual(45.5)).toBe(45.5)
    expect(limitarTaxaPercentual(100)).toBe(100)
    expect(limitarTaxaPercentual(450)).toBe(100)
  })

  it('calcula o funil histórico acumulado a partir de transições em historico_fases', () => {
    const terrenos: Terreno[] = [
      {
        id: 't1',
        titulo: 'Terreno 1',
        fase: 'Qualificação',
        corretor_nome: 'Corretor A',
        endereco: 'Rua 1',
        created: '2025-01-10T10:00:00Z',
        updated: '2025-01-10T10:00:00Z',
      } as Terreno,
      {
        id: 't2',
        titulo: 'Terreno 2',
        fase: 'Contrato',
        corretor_nome: 'Corretor B',
        endereco: 'Rua 2',
        created: '2025-02-10T10:00:00Z',
        updated: '2025-02-10T10:00:00Z',
      } as Terreno,
      {
        id: 't3',
        titulo: 'Terreno 3',
        fase: 'Descarte',
        corretor_nome: 'Corretor C',
        endereco: 'Rua 3',
        created: '2025-03-10T10:00:00Z',
        updated: '2025-03-10T10:00:00Z',
      } as Terreno,
    ]

    const historicos: HistoricoFase[] = [
      // t1 passou por Recebimento e Qualificação
      {
        id: 'h1',
        terreno: 't1',
        fase_anterior: '',
        fase_nova: 'Recebimento',
        created: '2025-01-10T10:00:00Z',
      },
      {
        id: 'h2',
        terreno: 't1',
        fase_anterior: 'Recebimento',
        fase_nova: 'Qualificação',
        created: '2025-01-15T10:00:00Z',
      },
      // t2 passou por Recebimento, Qualificação, Estudo, Proposta e Contrato
      {
        id: 'h3',
        terreno: 't2',
        fase_anterior: '',
        fase_nova: 'Recebimento',
        created: '2025-02-10T10:00:00Z',
      },
      {
        id: 'h4',
        terreno: 't2',
        fase_anterior: 'Recebimento',
        fase_nova: 'Qualificação',
        created: '2025-02-12T10:00:00Z',
      },
      {
        id: 'h5',
        terreno: 't2',
        fase_anterior: 'Qualificação',
        fase_nova: 'Estudo de Implantação',
        created: '2025-02-14T10:00:00Z',
      },
      {
        id: 'h6',
        terreno: 't2',
        fase_anterior: 'Estudo de Implantação',
        fase_nova: 'Proposta',
        created: '2025-02-16T10:00:00Z',
      },
      {
        id: 'h7',
        terreno: 't2',
        fase_anterior: 'Proposta',
        fase_nova: 'Contrato',
        created: '2025-02-20T10:00:00Z',
      },
      // t3 passou por Recebimento e depois Descarte
      {
        id: 'h8',
        terreno: 't3',
        fase_anterior: '',
        fase_nova: 'Recebimento',
        created: '2025-03-10T10:00:00Z',
      },
      {
        id: 'h9',
        terreno: 't3',
        fase_anterior: 'Recebimento',
        fase_nova: 'Descarte – Qualificação',
        created: '2025-03-12T10:00:00Z',
      },
    ]

    const resultado = calcularFunilGeralHistorico({
      terrenosPipeline: terrenos,
      historicos,
    })

    // Recebidos acumulados = 3 transições (t1, t2, t3)
    expect(resultado.totalRecebidos).toBe(3)
    // Qualificados acumulados = 2 transições (t1, t2)
    expect(resultado.totalQualificados).toBe(2)
    // Estudo acumulados = 1 (t2)
    expect(resultado.totalEstudo).toBe(1)
    // Proposta acumulados = 1 (t2)
    expect(resultado.totalProposta).toBe(1)
    // Contrato acumulados = 1 (t2)
    expect(resultado.totalContrato).toBe(1)
    // Descartados acumulados = 1 (t3)
    expect(resultado.totalDescartados).toBe(1)

    // Conversão Recebidos -> Qualificados: 2 / 3 = 66.7%
    expect(resultado.taxaRecebidosQualif).toBe('66.7')
    // Conversão Global Recebidos -> Contrato: 1 / 3 = 33.3%
    expect(resultado.taxaGlobalConversao).toBe('33.3')

    // Todas as taxas de transição entre degraus devem estar entre 0% e 100%
    resultado.degraus.forEach((d) => {
      expect(d.taxaPassagemDegrau).toBeGreaterThanOrEqual(0)
      expect(d.taxaPassagemDegrau).toBeLessThanOrEqual(100)
      expect(d.pctDoTopo).toBeGreaterThanOrEqual(0)
      expect(d.pctDoTopo).toBeLessThanOrEqual(100)
    })
  })

  it('respeita o filtro de Ano/Mês nas transições de historico_fases', () => {
    const terrenos: Terreno[] = [
      {
        id: 't1',
        titulo: 'Terreno 1',
        fase: 'Qualificação',
        corretor_nome: 'Corretor A',
        endereco: 'Rua 1',
        created: '2025-01-10T10:00:00Z',
        updated: '2025-01-10T10:00:00Z',
      } as Terreno,
      {
        id: 't2',
        titulo: 'Terreno 2',
        fase: 'Contrato',
        corretor_nome: 'Corretor B',
        endereco: 'Rua 2',
        created: '2024-05-10T10:00:00Z',
        updated: '2024-05-10T10:00:00Z',
      } as Terreno,
    ]

    const historicos: HistoricoFase[] = [
      {
        id: 'h1',
        terreno: 't1',
        fase_anterior: '',
        fase_nova: 'Recebimento',
        created: '2025-01-10T10:00:00Z',
      },
      {
        id: 'h2',
        terreno: 't1',
        fase_anterior: 'Recebimento',
        fase_nova: 'Qualificação',
        created: '2025-01-15T10:00:00Z',
      },
      {
        id: 'h3',
        terreno: 't2',
        fase_anterior: '',
        fase_nova: 'Recebimento',
        created: '2024-05-10T10:00:00Z',
      },
    ]

    // Filtra apenas o ano 2025
    const resultado2025 = calcularFunilGeralHistorico({
      terrenosPipeline: terrenos,
      historicos,
      selectedAnos: ['2025'],
    })

    expect(resultado2025.totalRecebidos).toBe(1)
    expect(resultado2025.totalQualificados).toBe(1)

    // Filtra ano 2024
    const resultado2024 = calcularFunilGeralHistorico({
      terrenosPipeline: terrenos,
      historicos,
      selectedAnos: ['2024'],
    })

    expect(resultado2024.totalRecebidos).toBe(1)
    expect(resultado2024.totalQualificados).toBe(0)
  })

  it('conta passagens repetidas se o mesmo terreno passar mais de uma vez pela mesma fase', () => {
    const terrenos: Terreno[] = [
      {
        id: 't1',
        titulo: 'Terreno Reciclado',
        fase: 'Recebimento',
        corretor_nome: 'Corretor A',
        endereco: 'Rua 1',
        created: '2025-01-10T10:00:00Z',
        updated: '2025-01-10T10:00:00Z',
      } as Terreno,
    ]

    const historicos: HistoricoFase[] = [
      {
        id: 'h1',
        terreno: 't1',
        fase_anterior: '',
        fase_nova: 'Recebimento',
        created: '2025-01-10T10:00:00Z',
      },
      {
        id: 'h2',
        terreno: 't1',
        fase_anterior: 'Recebimento',
        fase_nova: 'Descarte',
        created: '2025-01-12T10:00:00Z',
      },
      // Reativado/Reciclado e entrou novamente em Recebimento
      {
        id: 'h3',
        terreno: 't1',
        fase_anterior: 'Descarte',
        fase_nova: 'Recebimento',
        created: '2025-02-01T10:00:00Z',
      },
    ]

    const resultado = calcularFunilGeralHistorico({
      terrenosPipeline: terrenos,
      historicos,
    })

    // Deve contar as duas entradas em Recebimento
    expect(resultado.totalRecebidos).toBe(2)
    expect(resultado.totalDescartados).toBe(1)
  })
})
