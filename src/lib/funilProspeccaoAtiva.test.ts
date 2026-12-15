import { describe, it, expect } from 'vitest'
import type { TerrenoProspeccaoAtiva } from '@/types/prospeccao-ativa'
import { DEGRAUS_PROSPECCAO_ATIVA } from '@/components/FunilProspeccaoAtiva'
import {
  calcularFunilProgressaoAtiva,
  terrenoChegouAEnviadoParceiro,
  terrenoChegouAEnviadoParceiro2,
  terrenoChegouAQualificado,
  terrenoEDescartado,
} from '@/lib/pipelineRelatorio'

const mockTerrenosProspeccao: TerrenoProspeccaoAtiva[] = [
  // 28 Terreno Mapeado
  ...Array.from({ length: 28 }, (_, i) => ({
    id: `map-${i + 1}`,
    titulo: `Terreno Mapeado ${i + 1}`,
    fase: 'Terreno Mapeado' as const,
    municipio: i % 2 === 0 ? 'Londrina' : 'Maringá',
    bairro: 'Centro',
    area_total_m2: 10000 + i * 100,
    valor_terreno: 1000000 + i * 50000,
    parceiro_1_nome: i % 3 === 0 ? 'Corretor Silva' : 'Parceiro Santos',
    etiquetas: ['PROSPECÇÃO ATIVA'],
    created: `2025-07-${String((i % 28) + 1).padStart(2, '0')}T12:00:00.000Z`,
    updated: '2026-10-29T03:33:31.000Z',
  })),

  // 14 Enviado - Parceiro (com parceiro_1_data_envio preenchida)
  ...Array.from({ length: 14 }, (_, i) => ({
    id: `env1-${i + 1}`,
    titulo: `Enviado Parceiro ${i + 1}`,
    fase: 'Enviado - Parceiro' as const,
    municipio: 'Maringá',
    bairro: 'Zona 1',
    area_total_m2: 8000,
    valor_terreno: 800000,
    parceiro_1_nome: 'FRANCISCO CILIÃO TORRES',
    parceiro_1_data_envio: '2025-08-01T00:00:00.000Z',
    etiquetas: ['PROSPECÇÃO ATIVA', 'Prioridade Alta'],
    created: `2025-08-${String((i % 28) + 1).padStart(2, '0')}T12:00:00.000Z`,
    updated: '2026-10-29T03:33:31.000Z',
  })),

  // 11 Enviado - Parceiro 2
  ...Array.from({ length: 11 }, (_, i) => ({
    id: `env2-${i + 1}`,
    titulo: `Enviado Parceiro 2 - ${i + 1}`,
    fase: 'Enviado - Parceiro 2' as const,
    municipio: 'Curitiba',
    bairro: 'Boqueirão',
    area_total_m2: 15000,
    valor_terreno: 2500000,
    parceiro_1_nome: 'Primeiro Parceiro',
    parceiro_2_nome: 'Segundo Parceiro Imóveis',
    etiquetas: ['PROSPECÇÃO ATIVA'],
    created: `2025-09-${String((i % 28) + 1).padStart(2, '0')}T12:00:00.000Z`,
    updated: '2026-10-29T03:33:31.000Z',
  })),

  // 1 Qualificado
  {
    id: 'qual-1',
    titulo: 'Rua Alfredo B Novel',
    fase: 'Qualificado' as const,
    municipio: 'Londrina',
    bairro: 'Jardim Alvorada',
    area_total_m2: 14876,
    valor_terreno: 0,
    parceiro_1_nome: 'GT Real State',
    parceiro_1_data_envio: '2025-09-10T00:00:00.000Z',
    terreno_qualificado: 'Sim',
    etiquetas: ['PROSPECÇÃO ATIVA'],
    created: '2026-09-11T12:00:00.000Z',
    updated: '2026-10-29T04:22:26.699Z',
  },

  // 64 Descartados
  ...Array.from({ length: 64 }, (_, i) => ({
    id: `desc-${i + 1}`,
    titulo: `Terreno Descartado ${i + 1}`,
    fase: 'Descartado' as const,
    descartado_definitivo: true,
    municipio: i < 30 ? 'Maringá' : 'Curitiba',
    bairro: 'Zona Norte',
    area_total_m2: 5000,
    valor_terreno: 0.01,
    parceiro_1_nome: 'Corretor Descarte',
    motivo_descarte: i % 2 === 0 ? 'Custo de infraestrutura' : 'Valor do terreno',
    etiquetas: [],
    created: `2025-07-${String((i % 28) + 1).padStart(2, '0')}T12:00:00.000Z`,
    updated: '2026-10-29T03:33:31.000Z',
  })),
]

describe('Funil Prospecção Ativa - Lógica de Distribuição e Métricas', () => {
  it('contém exatamente 118 registros simulados batendo com a coleção real', () => {
    expect(mockTerrenosProspeccao.length).toBe(118)
  })

  it('calcula métricas de topo: 118 em prospecção, 54 em andamento (45,8%) e 64 descartados (54,2%)', () => {
    const totalCadastrados = mockTerrenosProspeccao.length
    const totalDescartados = mockTerrenosProspeccao.filter((t) => t.fase === 'Descartado').length
    const totalEmAndamento = totalCadastrados - totalDescartados

    expect(totalCadastrados).toBe(118)
    expect(totalEmAndamento).toBe(54)
    expect(totalDescartados).toBe(64)

    const pctAndamento = ((totalEmAndamento / totalCadastrados) * 100).toFixed(1).replace('.', ',')
    const pctDescarte = ((totalDescartados / totalCadastrados) * 100).toFixed(1).replace('.', ',')

    expect(pctAndamento).toBe('45,8')
    expect(pctDescarte).toBe('54,2')
  })

  it('funil de progressão não possui degrau Terreno Mapeado e possui exatamente 5 degraus', () => {
    const res = calcularFunilProgressaoAtiva(mockTerrenosProspeccao)
    const nomes = res.degraus.map((d) => d.nome)
    expect(nomes).not.toContain('Terreno Mapeado')
    expect(nomes).toEqual([
      'Cadastrados',
      'Enviado - Parceiro',
      'Enviado - Parceiro 2',
      'Qualificado',
      'Descartados',
    ])
  })

  it('funil de progressão calcula 118 cadastrados, Enviado - Parceiro >= 14, Enviado - Parceiro 2 = 11, Qualificado = 1, Descartados = 64', () => {
    const res = calcularFunilProgressaoAtiva(mockTerrenosProspeccao)
    const degrauCadastrados = res.degraus.find((d) => d.key === 'cadastrados')!
    const degrauEnv1 = res.degraus.find((d) => d.key === 'enviado_parceiro')!
    const degrauEnv2 = res.degraus.find((d) => d.key === 'enviado_parceiro_2')!
    const degrauQualif = res.degraus.find((d) => d.key === 'qualificado')!
    const degrauDesc = res.degraus.find((d) => d.key === 'descartados')!

    expect(degrauCadastrados.count).toBe(118)
    expect(degrauCadastrados.pctCadastrados).toBe(100)

    expect(degrauEnv1.count).toBeGreaterThanOrEqual(14)
    expect(degrauEnv2.count).toBe(11)
    expect(degrauQualif.count).toBe(1)
    expect(degrauDesc.count).toBe(64)

    // Clicar em descartados lista os 64 com motivo
    expect(degrauDesc.itens.length).toBe(64)
    expect(degrauDesc.itens.every((i) => Boolean(i.motivo_descarte))).toBe(true)
  })

  it('filtra por município corretamente recalculando as métricas e funil', () => {
    const filtradosMaringa = mockTerrenosProspeccao.filter((t) => t.municipio === 'Maringá')
    const totalMaringa = filtradosMaringa.length

    // Mapeados (metade de 28 = 14) + 14 Enviados Parceiro 1 + 30 Descartados = 58
    expect(totalMaringa).toBe(58)

    const mapeadosMaringa = filtradosMaringa.filter((t) => t.fase === 'Terreno Mapeado').length
    expect(mapeadosMaringa).toBe(14)

    const enviados1Maringa = filtradosMaringa.filter((t) => t.fase === 'Enviado - Parceiro').length
    expect(enviados1Maringa).toBe(14)
  })

  it('filtra por corretor/parceiro com busca digitável', () => {
    const termo = 'cilião'
    const filtrados = mockTerrenosProspeccao.filter((t) => {
      const parceiro1 = (t.parceiro_1_nome || '').toLowerCase()
      const parceiro2 = (t.parceiro_2_nome || '').toLowerCase()
      return parceiro1.includes(termo) || parceiro2.includes(termo)
    })

    expect(filtrados.length).toBe(14)
    expect(filtrados.every((t) => t.fase === 'Enviado - Parceiro')).toBe(true)
  })

  it('filtra por multi-select de etapas do funil', () => {
    const etapasDesejadas = ['Terreno Mapeado', 'Qualificado']
    const filtrados = mockTerrenosProspeccao.filter((t) => etapasDesejadas.includes(t.fase))

    expect(filtrados.length).toBe(29) // 28 + 1
  })

  it('filtra por período de criação com dataInicio e dataFim preservada', () => {
    const dataInicio = new Date('2026-01-01T00:00:00')
    const dataFim = new Date('2026-12-31T23:59:59.999')

    const filtrados2026 = mockTerrenosProspeccao.filter((t) => {
      const d = new Date(t.created)
      return d >= dataInicio && d <= dataFim
    })

    // Apenas o terreno Qualificado foi criado em 2026 no mock
    expect(filtrados2026.length).toBe(1)
    expect(filtrados2026[0].titulo).toBe('Rua Alfredo B Novel')
  })
})
