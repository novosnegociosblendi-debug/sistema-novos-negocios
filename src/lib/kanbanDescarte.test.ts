import { describe, it, expect } from 'vitest'
import { SUBCOLUNAS_DESCARTE, FASES_ATIVAS, isFaseDescarte, type Terreno } from '../types/terreno'

// Replica a lógica exata de correspondência de cartões por coluna/subcoluna de src/pages/Index.tsx
function matchPhaseCardsHelper(phase: string, items: Terreno[]): Terreno[] {
  const phaseNorm = (phase || '').trim().toLowerCase()

  // Subcolunas de Descarte
  if (isFaseDescarte(phase)) {
    return items.filter((item) => {
      const isDiscarded =
        isFaseDescarte(item.fase) || item.qualificacao_resultado === 'Desqualificado'
      if (!isDiscarded) return false

      const origem = (item.fase_origem_descarte || '').trim().toLowerCase()
      const itemFase = (item.fase || '').trim().toLowerCase()

      if (phase === 'Descarte Pré-Qualificação' || phase === 'Descarte – Pré-qualificação') {
        return (
          origem.includes('pré') ||
          origem.includes('pre') ||
          itemFase.includes('pré-qualificação') ||
          itemFase.includes('pre-qualificacao') ||
          itemFase.includes('pre qualificacao')
        )
      }
      if (phase === 'Descarte Qualificação') {
        const isPre =
          origem.includes('pré') ||
          origem.includes('pre') ||
          itemFase.includes('pré-qualificação') ||
          itemFase.includes('pre-qualificacao')
        if (isPre) return false
        return (
          origem.includes('qualificação') ||
          origem.includes('qualificacao') ||
          itemFase === 'descarte qualificação' ||
          itemFase === 'descarte – qualificação'
        )
      }
      if (phase === 'Descarte em Proposta') {
        return origem.includes('proposta') || itemFase.includes('proposta')
      }
      if (phase === 'Descarte Contrato') {
        return origem.includes('contrato') || itemFase.includes('contrato')
      }
      if (phase === 'Descarte Estudo de Implantação') {
        return (
          origem.includes('estudo') ||
          origem.includes('implantação') ||
          origem.includes('implantacao') ||
          itemFase.includes('estudo') ||
          itemFase.includes('implantação') ||
          itemFase.includes('implantacao')
        )
      }

      if (phase === 'Descarte') return true
      return false
    })
  }

  // Fases ativas regulares
  return items.filter((item) => {
    if (isFaseDescarte(item.fase) || item.qualificacao_resultado === 'Desqualificado') {
      return false
    }
    const itemFase = (item.fase || '').trim()
    if (itemFase === phase) return true
    if (itemFase.toLowerCase() === phaseNorm) return true
    if (phaseNorm === 'negócio fechado') {
      const f = itemFase.toLowerCase()
      return (
        f === 'negocio fechado' || f === 'negócio fechado' || f === 'fechado' || f === 'fechados'
      )
    }
    return false
  })
}

describe('Kanban Subcolunas de Descarte', () => {
  it('contém exatamente as 5 subcolunas na ordem do funil', () => {
    expect(SUBCOLUNAS_DESCARTE).toEqual([
      'Descarte – Pré-qualificação',
      'Descarte Qualificação',
      'Descarte Estudo de Implantação',
      'Descarte em Proposta',
      'Descarte Contrato',
    ])
  })

  it('isFaseDescarte reconhece cada subcoluna de descarte', () => {
    for (const subcol of SUBCOLUNAS_DESCARTE) {
      expect(isFaseDescarte(subcol)).toBe(true)
    }
  })

  it('posiciona terrenos descartados na subcoluna correta pela fase_origem_descarte', () => {
    const mockTerrenos: Terreno[] = [
      {
        id: '1',
        titulo: 'Terreno Pré-Qual',
        corretor_nome: 'Ana',
        corretor_empresa: '',
        corretor_email: '',
        telefone: '',
        area_parana: true,
        cidade: 'Curitiba',
        estado: 'PR',
        endereco: 'Rua 1',
        area_m2: 1000,
        preco: 100000,
        descricao: '',
        fase: 'Descarte',
        fase_origem_descarte: 'Pré-Qualificação',
        motivo_descarte: 'Zoneamento',
        prioridade: 'Média',
        origem_lead: '',
        primeira_vez: '',
        cidade_estrategica: '',
        zoneamento: '',
        max_pavimentos: '',
        condicao_comercial: '',
        area_liquida_minima: '',
        area_liquida_obs: '',
        topografia: '',
        entorno: '',
        infra_nao_incidente: '',
        valor_medio_regiao: 0,
        documentacao_completa: '',
        qualificacao_resultado: 'Desqualificado',
        observacao: '',
        descartado_em: '2023-01-01',
        created: '2023-01-01',
        updated: '2023-01-01',
      },
      {
        id: '2',
        titulo: 'Terreno Qualificação',
        corretor_nome: 'Beto',
        corretor_empresa: '',
        corretor_email: '',
        telefone: '',
        area_parana: true,
        cidade: 'Maringá',
        estado: 'PR',
        endereco: 'Rua 2',
        area_m2: 2000,
        preco: 200000,
        descricao: '',
        fase: 'Descarte',
        fase_origem_descarte: 'Qualificação',
        motivo_descarte: 'Preço',
        prioridade: 'Média',
        origem_lead: '',
        primeira_vez: '',
        cidade_estrategica: '',
        zoneamento: '',
        max_pavimentos: '',
        condicao_comercial: '',
        area_liquida_minima: '',
        area_liquida_obs: '',
        topografia: '',
        entorno: '',
        infra_nao_incidente: '',
        valor_medio_regiao: 0,
        documentacao_completa: '',
        qualificacao_resultado: 'Desqualificado',
        observacao: '',
        descartado_em: '2023-01-01',
        created: '2023-01-01',
        updated: '2023-01-01',
      },
      {
        id: '3',
        titulo: 'Terreno Proposta',
        corretor_nome: 'Carlos',
        corretor_empresa: '',
        corretor_email: '',
        telefone: '',
        area_parana: true,
        cidade: 'Londrina',
        estado: 'PR',
        endereco: 'Rua 3',
        area_m2: 3000,
        preco: 300000,
        descricao: '',
        fase: 'Descarte',
        fase_origem_descarte: 'Proposta',
        motivo_descarte: 'Sem acordo',
        prioridade: 'Média',
        origem_lead: '',
        primeira_vez: '',
        cidade_estrategica: '',
        zoneamento: '',
        max_pavimentos: '',
        condicao_comercial: '',
        area_liquida_minima: '',
        area_liquida_obs: '',
        topografia: '',
        entorno: '',
        infra_nao_incidente: '',
        valor_medio_regiao: 0,
        documentacao_completa: '',
        qualificacao_resultado: 'Desqualificado',
        observacao: '',
        descartado_em: '2023-01-01',
        created: '2023-01-01',
        updated: '2023-01-01',
      },
      {
        id: '4',
        titulo: 'Terreno Contrato',
        corretor_nome: 'Daniela',
        corretor_empresa: '',
        corretor_email: '',
        telefone: '',
        area_parana: true,
        cidade: 'Cascavel',
        estado: 'PR',
        endereco: 'Rua 4',
        area_m2: 4000,
        preco: 400000,
        descricao: '',
        fase: 'Descarte',
        fase_origem_descarte: 'Contrato',
        motivo_descarte: 'Garantias',
        prioridade: 'Média',
        origem_lead: '',
        primeira_vez: '',
        cidade_estrategica: '',
        zoneamento: '',
        max_pavimentos: '',
        condicao_comercial: '',
        area_liquida_minima: '',
        area_liquida_obs: '',
        topografia: '',
        entorno: '',
        infra_nao_incidente: '',
        valor_medio_regiao: 0,
        documentacao_completa: '',
        qualificacao_resultado: 'Desqualificado',
        observacao: '',
        descartado_em: '2023-01-01',
        created: '2023-01-01',
        updated: '2023-01-01',
      },
      {
        id: '5',
        titulo: 'Terreno Estudo',
        corretor_nome: 'Eduardo',
        corretor_empresa: '',
        corretor_email: '',
        telefone: '',
        area_parana: true,
        cidade: 'Ponta Grossa',
        estado: 'PR',
        endereco: 'Rua 5',
        area_m2: 5000,
        preco: 500000,
        descricao: '',
        fase: 'Descarte',
        fase_origem_descarte: 'Estudo de Implantação',
        motivo_descarte: 'Inviabilidade',
        prioridade: 'Média',
        origem_lead: '',
        primeira_vez: '',
        cidade_estrategica: '',
        zoneamento: '',
        max_pavimentos: '',
        condicao_comercial: '',
        area_liquida_minima: '',
        area_liquida_obs: '',
        topografia: '',
        entorno: '',
        infra_nao_incidente: '',
        valor_medio_regiao: 0,
        documentacao_completa: '',
        qualificacao_resultado: 'Desqualificado',
        observacao: '',
        descartado_em: '2023-01-01',
        created: '2023-01-01',
        updated: '2023-01-01',
      },
      {
        id: '6',
        titulo: 'Terreno Ativo',
        corretor_nome: 'Fernanda',
        corretor_empresa: '',
        corretor_email: '',
        telefone: '',
        area_parana: true,
        cidade: 'Curitiba',
        estado: 'PR',
        endereco: 'Rua 6',
        area_m2: 6000,
        preco: 600000,
        descricao: '',
        fase: 'Recebimento',
        prioridade: 'Média',
        origem_lead: '',
        primeira_vez: '',
        cidade_estrategica: '',
        zoneamento: '',
        max_pavimentos: '',
        condicao_comercial: '',
        area_liquida_minima: '',
        area_liquida_obs: '',
        topografia: '',
        entorno: '',
        infra_nao_incidente: '',
        valor_medio_regiao: 0,
        documentacao_completa: '',
        qualificacao_resultado: 'Pré-Qualificado',
        observacao: '',
        descartado_em: '',
        created: '2023-01-01',
        updated: '2023-01-01',
      },
    ]

    const preQual = matchPhaseCardsHelper('Descarte Pré-Qualificação', mockTerrenos)
    expect(preQual.map((t) => t.id)).toEqual(['1'])

    const qual = matchPhaseCardsHelper('Descarte Qualificação', mockTerrenos)
    expect(qual.map((t) => t.id)).toEqual(['2'])

    const prop = matchPhaseCardsHelper('Descarte em Proposta', mockTerrenos)
    expect(prop.map((t) => t.id)).toEqual(['3'])

    const cont = matchPhaseCardsHelper('Descarte Contrato', mockTerrenos)
    expect(cont.map((t) => t.id)).toEqual(['4'])

    const est = matchPhaseCardsHelper('Descarte Estudo de Implantação', mockTerrenos)
    expect(est.map((t) => t.id)).toEqual(['5'])

    // Não deve conter o ativo nas subcolunas de descarte
    const allDiscards = [...preQual, ...qual, ...prop, ...cont, ...est]
    expect(allDiscards.some((t) => t.id === '6')).toBe(false)
    expect(allDiscards.length).toBe(5)

    // O ativo deve estar na fase Recebimento
    const receb = matchPhaseCardsHelper('Recebimento', mockTerrenos)
    expect(receb.map((t) => t.id)).toEqual(['6'])
  })
})
