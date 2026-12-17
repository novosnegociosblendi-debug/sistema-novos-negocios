import { describe, it, expect } from 'vitest'
import {
  matchPipelinePhaseCards,
  terrenoPertenceAoPeriodo,
  terrenoPertenceAosAnosMeses,
  extrairAnosDisponiveis,
  calcularDescartesPorFase,
  terrenoPertenceAEtapaFunil,
  extrairEtapaFunilAtual,
  agruparTerrenosPorEtapaFunil,
  terrenoChegouANegocioFechado,
  classificarEstagioTerreno,
  calcularFunilHorizontal,
  recalcularPercentuaisEtapaAnterior,
  calcularEvolucaoMultiAno,
  classificarEtapaFunilProspeccaoAtiva,
  calcularFunilProspeccaoAtiva,
  type ItemFunilAtivaInput,
  calcularFunilProgressaoAtiva,
  obterDataReferenciaPipeline,
  construirMapaUltimaMovimentacao,
} from './pipelineRelatorio'
import {
  FASES_ATIVAS,
  SUBCOLUNAS_DESCARTE,
  isFaseDescarte,
  type HistoricoFase,
  type Terreno,
} from '@/types/terreno'

const mockTerrenos: Terreno[] = [
  {
    id: 't-receb',
    titulo: 'Terreno em Recebimento',
    corretor_nome: 'Marcos',
    corretor_empresa: 'MR',
    corretor_email: '',
    telefone: '',
    area_parana: true,
    cidade: 'Maringá',
    estado: 'PR',
    endereco: 'Rua A',
    area_m2: 5000,
    preco: 500000,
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
    qualificacao_resultado: '',
    observacao: '',
    descartado_em: '',
    created: '2022-10-15T12:00:00.000Z',
    updated: '2022-10-15T12:00:00.000Z',
  },
  {
    id: 't-prequal',
    titulo: 'Terreno em Pré-Qualificação',
    corretor_nome: 'Robson',
    corretor_empresa: '',
    corretor_email: '',
    telefone: '',
    area_parana: true,
    cidade: 'Londrina',
    estado: 'PR',
    endereco: 'Rua B',
    area_m2: 10000,
    preco: 1000000,
    descricao: '',
    fase: 'Pré-Qualificação',
    prioridade: 'Alta',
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
    created: '2021-08-10T12:00:00.000Z',
    updated: '2021-08-10T12:00:00.000Z',
  },
  {
    id: 't-desc-pre',
    titulo: 'Descarte em Pré-Qual',
    corretor_nome: 'Carlos',
    corretor_empresa: '',
    corretor_email: '',
    telefone: '',
    area_parana: true,
    cidade: 'Curitiba',
    estado: 'PR',
    endereco: 'Rua C',
    area_m2: 8000,
    preco: 800000,
    descricao: '',
    fase: 'Descarte',
    fase_origem_descarte: 'Pré-Qualificação',
    motivo_descarte: 'Zoneamento não permissível',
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
    descartado_em: '2022-10-06T00:00:00.000Z',
    created: '2022-10-06T12:00:00.000Z',
    updated: '2022-10-06T12:00:00.000Z',
  },
  {
    id: 't-desc-qual',
    titulo: 'Descarte em Qualificação',
    corretor_nome: 'Ana',
    corretor_empresa: '',
    corretor_email: '',
    telefone: '',
    area_parana: true,
    cidade: 'Curitiba',
    estado: 'PR',
    endereco: 'Rua D',
    area_m2: 12000,
    preco: 1200000,
    descricao: '',
    fase: 'Descarte',
    fase_origem_descarte: 'Qualificação',
    motivo_descarte: 'Forma de pagamento',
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
    descartado_em: '2024-08-15T00:00:00.000Z',
    created: '2024-08-15T12:00:00.000Z',
    updated: '2024-08-15T12:00:00.000Z',
  },
  {
    id: 't-fechado',
    titulo: 'Negócio Fechado',
    corretor_nome: 'Francisco',
    corretor_empresa: '',
    corretor_email: '',
    telefone: '',
    area_parana: true,
    cidade: 'Maringá',
    estado: 'PR',
    endereco: 'Rua E',
    area_m2: 15000,
    preco: 2500000,
    descricao: '',
    fase: 'Negócio Fechado',
    ano_fechamento: 2025,
    prioridade: 'Alta',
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
    qualificacao_resultado: 'Qualificado',
    observacao: '',
    descartado_em: '',
    created: '2022-04-10T12:00:00.000Z',
    updated: '2025-05-10T12:00:00.000Z',
  },
]

describe('pipelineRelatorio helper', () => {
  it('agrupa corretamente as fases ativas no mesmo padrão do Kanban', () => {
    const receb = matchPipelinePhaseCards('Recebimento', mockTerrenos)
    expect(receb.map((t) => t.id)).toEqual(['t-receb'])

    const pre = matchPipelinePhaseCards('Pré-Qualificação', mockTerrenos)
    expect(pre.map((t) => t.id)).toEqual(['t-prequal'])

    const fech = matchPipelinePhaseCards('Negócio Fechado', mockTerrenos)
    expect(fech.map((t) => t.id)).toEqual(['t-fechado'])
  })

  it('agrupa subcolunas de descarte espelhando o Kanban', () => {
    const descPre = matchPipelinePhaseCards('Descarte Pré-Qualificação', mockTerrenos)
    expect(descPre.map((t) => t.id)).toEqual(['t-desc-pre'])

    const descQual = matchPipelinePhaseCards('Descarte Qualificação', mockTerrenos)
    expect(descQual.map((t) => t.id)).toEqual(['t-desc-qual'])
  })

  it('extrai anos disponíveis dinamicamente incluindo ano_fechamento', () => {
    const anos = extrairAnosDisponiveis(mockTerrenos)
    expect(anos).toContain('2021')
    expect(anos).toContain('2022')
    expect(anos).toContain('2024')
    expect(anos).toContain('2025')
  })

  it('filtra período de mês e ano passado (ex: outubro/2022)', () => {
    const deOutubro2022 = mockTerrenos.filter((t) => terrenoPertenceAoPeriodo(t, '2022', '10'))
    expect(deOutubro2022.map((t) => t.id).sort()).toEqual(['t-desc-pre', 't-receb'].sort())
  })

  it('filtra por ano_fechamento quando ano é selecionado para Negócio Fechado', () => {
    const fechado2025 = mockTerrenos.filter((t) => terrenoPertenceAoPeriodo(t, '2025', 'all'))
    expect(fechado2025.map((t) => t.id)).toContain('t-fechado')
  })

  describe('terrenoPertenceAosAnosMeses (Filtro Múltiplo para os Cards do Pipeline)', () => {
    const t2026Jan = { id: '1', created: '2026-01-15T10:00:00Z' } as Terreno
    const t2026Mar = { id: '2', created: '2026-03-20T10:00:00Z' } as Terreno
    const t2025Jan = { id: '3', created: '2025-01-05T10:00:00Z' } as Terreno
    const t2025Abr = { id: '4', created: '2025-04-12T10:00:00Z' } as Terreno
    const t2024Nov = { id: '5', created: '2024-11-01T10:00:00Z' } as Terreno

    it('retorna true para todos quando nada estiver selecionado', () => {
      expect(terrenoPertenceAosAnosMeses(t2026Jan, [], [])).toBe(true)
      expect(terrenoPertenceAosAnosMeses(t2025Abr, [], [])).toBe(true)
      expect(terrenoPertenceAosAnosMeses(t2024Nov, [], [])).toBe(true)
    })

    it('filtra por um único ano selecionado (ex: só 2026)', () => {
      expect(terrenoPertenceAosAnosMeses(t2026Jan, ['2026'], [])).toBe(true)
      expect(terrenoPertenceAosAnosMeses(t2026Mar, ['2026'], [])).toBe(true)
      expect(terrenoPertenceAosAnosMeses(t2025Jan, ['2026'], [])).toBe(false)
      expect(terrenoPertenceAosAnosMeses(t2024Nov, ['2026'], [])).toBe(false)
    })

    it('filtra por múltiplos anos selecionados (ex: 2025 + 2026)', () => {
      const anos = ['2025', '2026']
      expect(terrenoPertenceAosAnosMeses(t2026Jan, anos, [])).toBe(true)
      expect(terrenoPertenceAosAnosMeses(t2025Abr, anos, [])).toBe(true)
      expect(terrenoPertenceAosAnosMeses(t2024Nov, anos, [])).toBe(false)
    })

    it('filtra por múltiplos meses selecionados (ex: Janeiro, Março e Abril)', () => {
      const meses = ['01', '03', '04']
      expect(terrenoPertenceAosAnosMeses(t2026Jan, [], meses)).toBe(true) // Jan
      expect(terrenoPertenceAosAnosMeses(t2026Mar, [], meses)).toBe(true) // Mar
      expect(terrenoPertenceAosAnosMeses(t2025Abr, [], meses)).toBe(true) // Abr
      expect(terrenoPertenceAosAnosMeses(t2024Nov, [], meses)).toBe(false) // Nov
    })

    it('combina múltiplos anos e múltiplos meses corretamente', () => {
      expect(terrenoPertenceAosAnosMeses(t2026Jan, ['2026'], ['01', '03'])).toBe(true)
      expect(terrenoPertenceAosAnosMeses(t2026Mar, ['2026'], ['01', '03'])).toBe(true)
      expect(terrenoPertenceAosAnosMeses(t2025Jan, ['2026'], ['01', '03'])).toBe(false)
      const t2026Abr = { id: '6', created: '2026-04-10T10:00:00Z' } as Terreno
      expect(terrenoPertenceAosAnosMeses(t2026Abr, ['2026'], ['01', '03'])).toBe(false)
    })

    it('suporta ano_fechamento em Negócio Fechado se aplicável', () => {
      const tFechado = {
        id: 'fech-1',
        fase: 'Negócio Fechado',
        ano_fechamento: 2026,
        created: '2024-10-10T10:00:00Z',
      } as Terreno

      expect(terrenoPertenceAosAnosMeses(tFechado, ['2026'], [])).toBe(true)
      expect(terrenoPertenceAosAnosMeses(tFechado, ['2025'], [])).toBe(false)
    })

    describe('Nova Regra de Data de Referência: Última Movimentação com Fallback para Criação', () => {
      // Caso 1: Terreno Av Júlio Limonta, 82 criado em 10/07/2025 e movido para Contrato em 2026
      const julioLimonta = {
        id: 'tYXd2LOjqAc18IY',
        titulo: 'Av Júlio Limonta, 82',
        fase: 'Contrato',
        created: '2025-07-10T14:30:00.000Z',
      } as Terreno

      const historicosJulio: HistoricoFase[] = [
        {
          id: 'h1',
          terreno: 'tYXd2LOjqAc18IY',
          fase_anterior: 'Recebimento',
          fase_nova: 'Qualificação',
          created: '2025-08-01T10:00:00.000Z',
        } as HistoricoFase,
        {
          id: 'h2',
          terreno: 'tYXd2LOjqAc18IY',
          fase_anterior: 'Proposta',
          fase_nova: 'Contrato',
          created: '2026-03-30T17:18:29.215Z',
        } as HistoricoFase,
      ]

      // Caso 2: Terreno nunca movido (sem nenhum registro em historico_fases)
      const terrenoNuncaMovido = {
        id: 't-nunca-movido',
        titulo: 'Terreno Estático 2025',
        fase: 'Recebimento',
        created: '2025-04-12T08:00:00.000Z',
      } as Terreno

      it('obterDataReferenciaPipeline retorna a última transição de historico_fases quando houver', () => {
        const dataRef = obterDataReferenciaPipeline(julioLimonta, historicosJulio)
        expect(dataRef).toBe('2026-03-30T17:18:29.215Z')
      })

      it('obterDataReferenciaPipeline usa a data de cadastro (created) como fallback quando nunca movido', () => {
        const dataRef = obterDataReferenciaPipeline(terrenoNuncaMovido, historicosJulio)
        expect(dataRef).toBe('2025-04-12T08:00:00.000Z')

        const dataRefSemHistoricos = obterDataReferenciaPipeline(terrenoNuncaMovido, [])
        expect(dataRefSemHistoricos).toBe('2025-04-12T08:00:00.000Z')
      })

      it('funciona com mapa pré-construído (construirMapaUltimaMovimentacao)', () => {
        const mapa = construirMapaUltimaMovimentacao(historicosJulio)
        expect(mapa['tYXd2LOjqAc18IY']).toBe('2026-03-30T17:18:29.215Z')
        expect(mapa['t-nunca-movido']).toBeUndefined()

        expect(obterDataReferenciaPipeline(julioLimonta, mapa)).toBe('2026-03-30T17:18:29.215Z')
        expect(obterDataReferenciaPipeline(terrenoNuncaMovido, mapa)).toBe(
          '2025-04-12T08:00:00.000Z',
        )
      })

      it('com só 2026 marcado no filtro, Julio Limonta (criado em 2025, movido em 2026) APARECE', () => {
        const mapa = construirMapaUltimaMovimentacao(historicosJulio)
        // Com filtro só 2026
        expect(terrenoPertenceAosAnosMeses(julioLimonta, ['2026'], [], mapa)).toBe(true)
        // Com filtro só 2025
        expect(terrenoPertenceAosAnosMeses(julioLimonta, ['2025'], [], mapa)).toBe(false)
      })

      it('terreno nunca movido conta no ano/mês de cadastro (fallback)', () => {
        const mapa = construirMapaUltimaMovimentacao(historicosJulio)
        // Criado em 2025-04
        expect(terrenoPertenceAosAnosMeses(terrenoNuncaMovido, ['2025'], [], mapa)).toBe(true)
        expect(terrenoPertenceAosAnosMeses(terrenoNuncaMovido, ['2026'], [], mapa)).toBe(false)
        expect(terrenoPertenceAosAnosMeses(terrenoNuncaMovido, ['2025'], ['04'], mapa)).toBe(true)
        expect(terrenoPertenceAosAnosMeses(terrenoNuncaMovido, ['2025'], ['05'], mapa)).toBe(false)
      })

      it('terreno movido hoje aparece no mês/ano da movimentação e não da criação', () => {
        const mapa = construirMapaUltimaMovimentacao(historicosJulio)
        // Movimentado em Março (03) de 2026
        expect(terrenoPertenceAosAnosMeses(julioLimonta, ['2026'], ['03'], mapa)).toBe(true)
        // Não pertence a Julho (07) de 2026 (07 era o mês de criação)
        expect(terrenoPertenceAosAnosMeses(julioLimonta, ['2026'], ['07'], mapa)).toBe(false)
      })

      it('desmarcar tudo volta ao total geral (retorna true para ambos)', () => {
        const mapa = construirMapaUltimaMovimentacao(historicosJulio)
        expect(terrenoPertenceAosAnosMeses(julioLimonta, [], [], mapa)).toBe(true)
        expect(terrenoPertenceAosAnosMeses(terrenoNuncaMovido, [], [], mapa)).toBe(true)
      })

      it('extrairAnosDisponiveis inclui os anos das movimentações', () => {
        const mapa = construirMapaUltimaMovimentacao(historicosJulio)
        const anos = extrairAnosDisponiveis([julioLimonta, terrenoNuncaMovido], mapa)
        expect(anos).toContain('2026')
        expect(anos).toContain('2025')
      })
    })
  })

  it('calcula o resumo de descartes por fase com rótulos Descarte <Fase> e motivos', () => {
    const descartados = mockTerrenos.filter((t) => t.fase === 'Descarte')
    const resumo = calcularDescartesPorFase(descartados)

    const fasePre = resumo.find((r) => r.rotulo === 'Descarte Pré-Qualificação')
    expect(fasePre).toBeDefined()
    expect(fasePre?.qtd).toBe(1)
    expect(fasePre?.motivos[0].motivo).toBe('Zoneamento não permissível')

    const faseQual = resumo.find((r) => r.rotulo === 'Descarte Qualificação')
    expect(faseQual).toBeDefined()
    expect(faseQual?.qtd).toBe(1)
    expect(faseQual?.motivos[0].motivo).toBe('Forma de pagamento')
  })

  describe('Funil Geral - Foto Atual do Pipeline 1:1 com o Kanban', () => {
    const mockTerrenosFunil: Terreno[] = [
      // 1. Recebimento -> Degrau Recebidos
      {
        id: 't-rec-1',
        titulo: 'Terreno Recebido 1',
        cidade: 'Londrina',
        estado: 'PR',
        fase: 'Recebimento',
        preco: 500000,
        area_m2: 1000,
        origem_lead: 'Corretor parceiro',
        terreno_qualificado: 'Não',
        created: '2026-01-10T12:00:00.000Z',
        updated: '2026-01-10T12:00:00.000Z',
      } as Terreno,

      // 2. Pré-Qualificação NÃO é degrau Qualificados (apenas fase Qualificação é degrau Qualificados)
      {
        id: 't-prequal-1',
        titulo: 'Terreno Pré-Qualificação 1',
        cidade: 'Londrina',
        estado: 'PR',
        fase: 'Pré-Qualificação',
        preco: 600000,
        area_m2: 1200,
        origem_lead: 'Prospecção Web',
        created: '2026-01-11T12:00:00.000Z',
        updated: '2026-01-11T12:00:00.000Z',
      } as Terreno,

      // 3. Qualificação -> Degrau Qualificados
      {
        id: 't-qual-1',
        titulo: 'Terreno Qualificação 1',
        cidade: 'Maringá',
        estado: 'PR',
        fase: 'Qualificação',
        preco: 800000,
        area_m2: 2000,
        origem_lead: 'Corretor parceiro',
        terreno_qualificado: 'Sim',
        created: '2026-01-12T12:00:00.000Z',
        updated: '2026-01-12T12:00:00.000Z',
      } as Terreno,

      // 4. Estudo de Implantação -> Degrau Estudo
      {
        id: 't-estudo-imp',
        titulo: 'Terreno Estudo Implantação',
        cidade: 'Curitiba',
        estado: 'PR',
        fase: 'Estudo de Implantação',
        preco: 1200000,
        area_m2: 3000,
        origem_lead: 'Prospecção Ativa',
        created: '2026-01-13T12:00:00.000Z',
        updated: '2026-01-13T12:00:00.000Z',
      } as Terreno,

      // 5. Estudo de Massa -> Degrau Estudo
      {
        id: 't-estudo-massa',
        titulo: 'Terreno Estudo Massa',
        cidade: 'Curitiba',
        estado: 'PR',
        fase: 'Estudo de Massa',
        preco: 1500000,
        area_m2: 3500,
        origem_lead: 'Reciclagem',
        passou_reciclagem: true,
        created: '2026-01-14T12:00:00.000Z',
        updated: '2026-01-14T12:00:00.000Z',
      } as Terreno,

      // 6. Proposta -> Degrau Proposta
      {
        id: 't-prop-1',
        titulo: 'Terreno Proposta 1',
        cidade: 'Londrina',
        estado: 'PR',
        fase: 'Proposta',
        preco: 2000000,
        area_m2: 4000,
        origem_lead: 'Corretor parceiro',
        created: '2026-01-15T12:00:00.000Z',
        updated: '2026-01-15T12:00:00.000Z',
      } as Terreno,

      // 7. Contrato -> Degrau Contrato
      {
        id: 't-cont-1',
        titulo: 'Terreno Contrato 1',
        cidade: 'Londrina',
        estado: 'PR',
        fase: 'Contrato',
        preco: 2500000,
        area_m2: 5000,
        origem_lead: 'Corretor parceiro',
        created: '2026-01-16T12:00:00.000Z',
        updated: '2026-01-16T12:00:00.000Z',
      } as Terreno,

      // 8. Negócio Fechado -> Degrau Contrato
      {
        id: 't-fech-1',
        titulo: 'Terreno Negócio Fechado 1',
        cidade: 'Londrina',
        estado: 'PR',
        fase: 'Negócio Fechado',
        preco: 3000000,
        area_m2: 6000,
        origem_lead: 'Corretor parceiro',
        ano_fechamento: 2026,
        created: '2025-11-20T12:00:00.000Z',
        updated: '2026-01-17T12:00:00.000Z',
      } as Terreno,

      // 9. Descarte com fase_origem_descarte='Contrato' (NÃO deve entrar no funil)
      {
        id: 't-desc-orig-contrato',
        titulo: 'Terreno Descartado em Contrato',
        cidade: 'Londrina',
        estado: 'PR',
        fase: 'Descarte',
        fase_origem_descarte: 'Contrato',
        motivo_descarte: 'Desistência',
        preco: 1000000,
        area_m2: 2000,
        created: '2026-01-05T12:00:00.000Z',
        updated: '2026-01-10T12:00:00.000Z',
      } as Terreno,

      // 10. Descarte com fase_origem_descarte='Qualificação' (NÃO deve entrar no funil)
      {
        id: 't-desc-orig-qualif',
        titulo: 'Terreno Descartado em Qualificação',
        cidade: 'Londrina',
        estado: 'PR',
        fase: 'Descarte – Qualificação',
        fase_origem_descarte: 'Qualificação',
        motivo_descarte: 'Preço elevado',
        preco: 700000,
        area_m2: 1500,
        created: '2026-01-08T12:00:00.000Z',
        updated: '2026-01-10T12:00:00.000Z',
      } as Terreno,

      // 11. Terreno desqualificado ativo (qualificacao_resultado='Desqualificado') (NÃO deve entrar no funil)
      {
        id: 't-desqualificado',
        titulo: 'Terreno Desqualificado',
        cidade: 'Londrina',
        estado: 'PR',
        fase: 'Recebimento',
        qualificacao_resultado: 'Desqualificado',
        preco: 400000,
        area_m2: 800,
        created: '2026-01-02T12:00:00.000Z',
        updated: '2026-01-02T12:00:00.000Z',
      } as Terreno,
    ]

    it('identifica a etapa atual individual de forma não cumulativa', () => {
      expect(extrairEtapaFunilAtual(mockTerrenosFunil[0])).toBe('Recebidos') // Recebimento
      expect(extrairEtapaFunilAtual(mockTerrenosFunil[1])).toBeNull() // Pré-Qualificação (não entra no degrau Qualificados nem em outros)
      expect(extrairEtapaFunilAtual(mockTerrenosFunil[2])).toBe('Qualificados') // Qualificação
      expect(extrairEtapaFunilAtual(mockTerrenosFunil[3])).toBe('Estudo') // Estudo de Implantação
      expect(extrairEtapaFunilAtual(mockTerrenosFunil[4])).toBe('Estudo') // Estudo de Massa
      expect(extrairEtapaFunilAtual(mockTerrenosFunil[5])).toBe('Proposta') // Proposta
      expect(extrairEtapaFunilAtual(mockTerrenosFunil[6])).toBe('Contrato') // Contrato
      expect(extrairEtapaFunilAtual(mockTerrenosFunil[7])).toBe('Contrato') // Negócio Fechado

      // Terrenos descartados NÃO entram em nenhum degrau
      expect(extrairEtapaFunilAtual(mockTerrenosFunil[8])).toBeNull() // Descarte
      expect(extrairEtapaFunilAtual(mockTerrenosFunil[9])).toBeNull() // Descarte – Qualificação
      expect(extrairEtapaFunilAtual(mockTerrenosFunil[10])).toBeNull() // Desqualificado
    })

    it('agrupa os terrenos em cada degrau com contagens 1:1 com o Kanban', () => {
      const grupos = agruparTerrenosPorEtapaFunil(mockTerrenosFunil)

      expect(grupos.Recebidos.map((t) => t.id)).toEqual(['t-rec-1'])
      expect(grupos.Recebidos.length).toBe(1)

      expect(grupos.Qualificados.map((t) => t.id)).toEqual(['t-qual-1'])
      expect(grupos.Qualificados.length).toBe(1) // apenas fase Qualificação, excluindo Pré-Qualificação (t-prequal-1) e descartados

      expect(grupos.Estudo.map((t) => t.id).sort()).toEqual(
        ['t-estudo-imp', 't-estudo-massa'].sort(),
      )
      expect(grupos.Estudo.length).toBe(2)

      expect(grupos.Proposta.map((t) => t.id)).toEqual(['t-prop-1'])
      expect(grupos.Proposta.length).toBe(1)

      expect(grupos.Contrato.map((t) => t.id).sort()).toEqual(['t-cont-1', 't-fech-1'].sort())
      expect(grupos.Contrato.length).toBe(2)
    })

    it('testa com filtro de período de 2026 e 2025', () => {
      // Filtrando ano 2026
      const terrenos2026 = mockTerrenosFunil.filter((t) =>
        terrenoPertenceAoPeriodo(t, '2026', 'all'),
      )
      const grupos2026 = agruparTerrenosPorEtapaFunil(terrenos2026)

      expect(grupos2026.Recebidos.length).toBe(1)
      expect(grupos2026.Qualificados.length).toBe(1)
      expect(grupos2026.Estudo.length).toBe(2)
      expect(grupos2026.Proposta.length).toBe(1)
      // t-fech-1 tem ano_fechamento 2026, t-cont-1 criado em 2026
      expect(grupos2026.Contrato.length).toBe(2)

      // Filtrando ano 2025
      const terrenos2025 = mockTerrenosFunil.filter((t) =>
        terrenoPertenceAoPeriodo(t, '2025', 'all'),
      )
      const grupos2025 = agruparTerrenosPorEtapaFunil(terrenos2025)
      // Em 2025 nenhum desses ativos foi criado em 2025 (exceto t-fech-1 que fechou em 2026)
      expect(grupos2025.Recebidos.length).toBe(0)
      expect(grupos2025.Qualificados.length).toBe(0)
    })

    it('garante que terrenos descartados nunca entram mesmo se etapa for checada individualmente', () => {
      const descartado = mockTerrenosFunil[8]
      expect(terrenoPertenceAEtapaFunil('Recebidos', descartado)).toBe(false)
      expect(terrenoPertenceAEtapaFunil('Qualificados', descartado)).toBe(false)
      expect(terrenoPertenceAEtapaFunil('Estudo', descartado)).toBe(false)
      expect(terrenoPertenceAEtapaFunil('Proposta', descartado)).toBe(false)
      expect(terrenoPertenceAEtapaFunil('Contrato', descartado)).toBe(false)
    })
  })

  describe('Funil Horizontal Completo (8 Degraus)', () => {
    const mockCompleto: Terreno[] = [
      // Recebimento
      {
        id: 'h-rec',
        titulo: 'Recebimento ativo',
        fase: 'Recebimento',
        created: '2021-01-20T12:00:00.000Z',
      } as Terreno,
      // Pré-Qualificação ativa
      {
        id: 'h-pre-atv',
        titulo: 'Pré-Qual ativo',
        fase: 'Pré-Qualificação',
        created: '2021-02-15T12:00:00.000Z',
      } as Terreno,
      // Descarte em Pré-Qualificação
      {
        id: 'h-pre-desc',
        titulo: 'Pré-Qual descartado',
        fase: 'Descarte',
        fase_origem_descarte: 'Pré-Qualificação',
        created: '2021-03-10T12:00:00.000Z',
      } as Terreno,
      // Qualificação ativa
      {
        id: 'h-qual-atv',
        titulo: 'Qualificação ativa',
        fase: 'Qualificação',
        created: '2022-04-10T12:00:00.000Z',
      } as Terreno,
      // Descarte em Qualificação
      {
        id: 'h-qual-desc',
        titulo: 'Qualificação descartada',
        fase: 'Descarte',
        fase_origem_descarte: 'Qualificação',
        created: '2022-05-12T12:00:00.000Z',
      } as Terreno,
      // Descarte em Visita Terreno
      {
        id: 'h-visita-desc',
        titulo: 'Visita descartada',
        fase: 'Descarte',
        fase_origem_descarte: 'Visita Terreno',
        created: '2023-01-10T12:00:00.000Z',
      } as Terreno,
      // Proposta ativa
      {
        id: 'h-prop-atv',
        titulo: 'Proposta ativa',
        fase: 'Proposta',
        created: '2023-08-10T12:00:00.000Z',
      } as Terreno,
      // Descarte em Proposta
      {
        id: 'h-prop-desc',
        titulo: 'Proposta descartada',
        fase: 'Descarte',
        fase_origem_descarte: 'Proposta',
        created: '2023-09-10T12:00:00.000Z',
      } as Terreno,
      // Estudo de Implantação ativo
      {
        id: 'h-est-atv',
        titulo: 'Estudo ativo',
        fase: 'Estudo de Implantação',
        created: '2024-02-10T12:00:00.000Z',
      } as Terreno,
      // Descarte Estudo de Implantação
      {
        id: 'h-est-desc',
        titulo: 'Estudo descartado',
        fase: 'Descarte',
        fase_origem_descarte: 'Estudo de Implantação',
        created: '2024-03-10T12:00:00.000Z',
      } as Terreno,
      // Contrato ativo
      {
        id: 'h-cont-atv',
        titulo: 'Contrato ativo',
        fase: 'Contrato',
        created: '2025-05-10T12:00:00.000Z',
      } as Terreno,
      // Descarte em Contrato
      {
        id: 'h-cont-desc',
        titulo: 'Contrato descartado',
        fase: 'Descarte',
        fase_origem_descarte: 'Contrato',
        created: '2025-06-10T12:00:00.000Z',
      } as Terreno,
      // Negócio Fechado
      {
        id: 'h-fechado',
        titulo: 'Negócio fechado',
        fase: 'Negócio Fechado',
        ano_fechamento: 2026,
        created: '2026-03-10T12:00:00.000Z',
      } as Terreno,
    ]

    it('calcula os 8 degraus com lógica cumulativa e garante que nunca crescem de cima para baixo', () => {
      const resultado = calcularFunilHorizontal(mockCompleto)

      // Total de 13 cadastrados
      expect(resultado.totalCadastrados).toBe(13)
      expect(resultado.totalFechados).toBe(1)
      expect(resultado.totalDescartados).toBe(6) // 6 descartados
      expect(resultado.totalEmAndamento).toBe(6) // 6 ativos
      expect(resultado.terrenosEmAndamento.length).toBe(6)
      expect(
        resultado.terrenosEmAndamento.every(
          (t) => !t.ano_fechamento && !t.fase.includes('Descarte'),
        ),
      ).toBe(true)

      // 8 degraus
      expect(resultado.degraus.length).toBe(8)
      expect(resultado.degraus.map((d) => d.id)).toEqual([
        'recebimento',
        'pre_qualificacao',
        'qualificacao',
        'visita_terreno',
        'proposta',
        'estudo_implantacao',
        'contrato',
        'negocio_fechado',
      ])

      // Regra fundamental: os degraus NUNCA crescem de cima para baixo
      for (let i = 1; i < resultado.degraus.length; i++) {
        expect(resultado.degraus[i].total).toBeLessThanOrEqual(resultado.degraus[i - 1].total)
      }

      // Recebimento = todos (13)
      expect(resultado.degraus[0].total).toBe(13)
      // Pré-qualificação (exclui h-rec que parou em recebimento): 12
      expect(resultado.degraus[1].total).toBe(12)
      // Negócio fechado: 1
      expect(resultado.degraus[7].total).toBe(1)
      expect(resultado.degraus[7].fechados).toBe(1)
      expect(resultado.degraus[7].textoDetalhe).toBe('1 fechados')
    })

    it('classifica corretamente os estágios de terrenos incluindo visitas e estudos', () => {
      expect(classificarEstagioTerreno({ fase: 'Recebimento' } as Terreno)).toBe(0)
      expect(classificarEstagioTerreno({ fase: 'Pré-Qualificação' } as Terreno)).toBe(1)
      expect(
        classificarEstagioTerreno({
          fase: 'Descarte',
          fase_origem_descarte: 'Pré-Qualificação',
        } as Terreno),
      ).toBe(1)
      expect(classificarEstagioTerreno({ fase: 'Qualificação' } as Terreno)).toBe(2)
      expect(
        classificarEstagioTerreno({
          fase: 'Descarte',
          fase_origem_descarte: 'Visita Terreno',
        } as Terreno),
      ).toBe(3)
      expect(classificarEstagioTerreno({ fase: 'Proposta' } as Terreno)).toBe(4)
      expect(classificarEstagioTerreno({ fase: 'Estudo de Implantação' } as Terreno)).toBe(5)
      expect(classificarEstagioTerreno({ fase: 'Estudo de Massa' } as Terreno)).toBe(5)
      expect(classificarEstagioTerreno({ fase: 'Contrato' } as Terreno)).toBe(6)
      expect(
        classificarEstagioTerreno({ fase: 'Negócio Fechado', ano_fechamento: 2025 } as Terreno),
      ).toBe(7)
    })

    describe('recalcularPercentuaisEtapaAnterior', () => {
      it('recalcula corretamente o % da etapa anterior para filtros parciais', () => {
        // Exemplo: mock com 199 recebimento, 195 pré-qualificação, 46 qualificação
        const resultado = calcularFunilHorizontal(mockCompleto)
        // Pré-qualificação (12) e Qualificação (10 no mock)
        const preQual = resultado.degraus.find((d) => d.id === 'pre_qualificacao')!
        const qual = resultado.degraus.find((d) => d.id === 'qualificacao')!

        const selecionados = [preQual, qual]
        const recalculados = recalcularPercentuaisEtapaAnterior(selecionados)

        // Primeiro degrau visível da seleção não tem etapa anterior
        expect(recalculados[0].pctEtapaAnterior).toBeNull()
        // Segundo degrau visível tem o percentual em relação ao primeiro degrau visível
        expect(recalculados[1].pctEtapaAnterior).toBe((qual.total / preQual.total) * 100)
      })

      it('recalcula corretamente com etapas não adjacentes (Recebimento + Proposta)', () => {
        const resultado = calcularFunilHorizontal(mockCompleto)
        const receb = resultado.degraus.find((d) => d.id === 'recebimento')!
        const prop = resultado.degraus.find((d) => d.id === 'proposta')!

        const selecionados = [receb, prop]
        const recalculados = recalcularPercentuaisEtapaAnterior(selecionados)

        expect(recalculados[0].pctEtapaAnterior).toBeNull()
        expect(recalculados[1].pctEtapaAnterior).toBe((prop.total / receb.total) * 100)
      })

      it('mantém percentuais originais quando todos os degraus são passados', () => {
        const resultado = calcularFunilHorizontal(mockCompleto)
        const recalculados = recalcularPercentuaisEtapaAnterior(resultado.degraus)

        for (let i = 0; i < resultado.degraus.length; i++) {
          expect(recalculados[i].pctEtapaAnterior).toBe(resultado.degraus[i].pctEtapaAnterior)
        }
      })
    })
  })

  describe('calcularEvolucaoMultiAno', () => {
    const terrenosEvolucao: Terreno[] = [
      // Entradas 2025: 1 em Jan (+ o fechado de 2026, cadastrado em jan/2025), 2 em Mar
      {
        id: 'ev-1',
        titulo: 'Terreno Jan 2025',
        fase: 'Recebimento',
        created: '2025-01-15T10:00:00.000Z',
      } as Terreno,
      {
        id: 'ev-2',
        titulo: 'Terreno Mar 2025 A',
        fase: 'Qualificação',
        created: '2025-03-05T10:00:00.000Z',
      } as Terreno,
      {
        id: 'ev-3',
        titulo: 'Terreno Mar 2025 B',
        fase: 'Proposta',
        created: '2025-03-20T10:00:00.000Z',
      } as Terreno,
      // Fechado em 2025 com criação em Março (2024-03-10) -> ponto fica em Março
      {
        id: 'ev-fech-2025',
        titulo: 'Fechado 2025',
        fase: 'Negócio Fechado',
        ano_fechamento: 2025,
        created: '2024-03-10T10:00:00.000Z',
      } as Terreno,
      // Entradas 2026: 1 em Jan, 1 em Fev
      {
        id: 'ev-4',
        titulo: 'Terreno Jan 2026',
        fase: 'Recebimento',
        created: '2026-01-10T10:00:00.000Z',
      } as Terreno,
      {
        id: 'ev-5',
        titulo: 'Terreno Fev 2026',
        fase: 'Recebimento',
        created: '2026-02-12T10:00:00.000Z',
      } as Terreno,
      // Fechado em 2026 com criação em Jan (2025-01-20) -> ponto fica em Janeiro
      {
        id: 'ev-fech-2026',
        titulo: 'Fechado 2026',
        fase: 'Negócio Fechado',
        ano_fechamento: 2026,
        created: '2025-01-20T10:00:00.000Z',
      } as Terreno,
      // Descarte em 2025 (NÃO deve ser contabilizado no gráfico de evolução comparativo)
      {
        id: 'ev-desc',
        titulo: 'Descarte 2025',
        fase: 'Descarte',
        descartado_em: '2025-03-10T10:00:00.000Z',
        created: '2025-03-01T10:00:00.000Z',
      } as Terreno,
    ]

    it('agrega corretamente múltiplos anos selecionados (2025 e 2026)', () => {
      const pontos = calcularEvolucaoMultiAno(terrenosEvolucao, ['2025', '2026'])

      expect(pontos.length).toBe(12) // Jan a Dez

      const jan = pontos[0]
      expect(jan.mes).toBe('Jan')
      // ev-1 (15/01/2025) + ev-fech-2026, que foi cadastrado em 20/01/2025 e fechou em 2026
      expect(jan.entradas_2025).toBe(2)
      expect(jan.fechados_2025).toBe(0)
      expect(jan.entradas_2026).toBe(1)
      expect(jan.fechados_2026).toBe(1) // ev-fech-2026 criado em jan

      const fev = pontos[1]
      expect(fev.mes).toBe('Fev')
      expect(fev.entradas_2025).toBe(0)
      expect(fev.entradas_2026).toBe(1)

      const mar = pontos[2]
      expect(mar.mes).toBe('Mar')
      expect(mar.entradas_2025).toBe(3) // ev-2, ev-3, ev-desc (descarte foi criado em 2025-03 e conta em entradas)
      expect(mar.fechados_2025).toBe(1) // ev-fech-2025 criado em março
      expect(mar.entradas_2026).toBe(0)
      expect(mar.fechados_2026).toBe(0)

      // Descartes não possuem série própria nos pontos
      expect((jan as Record<string, unknown>).descartados).toBeUndefined()
    })

    it('funciona com apenas um ano selecionado', () => {
      const pontos = calcularEvolucaoMultiAno(terrenosEvolucao, ['2026'])
      const jan = pontos[0]

      expect(jan.entradas_2026).toBe(1)
      expect(jan.fechados_2026).toBe(1)
      expect((jan as Record<string, unknown>).entradas_2025).toBeUndefined()
    })
  })

  // ---------------------------------------------------------------------------
  // FUNIL DA PROSPECÇÃO ATIVA COM DESCARTADOS
  // ---------------------------------------------------------------------------
  describe('Funil da Prospecção Ativa (com suporte a Descartados)', () => {
    // Conjunto que reflete exatamente a composição real da base:
    // 118 registros no total:
    // - 64 Descartados
    // - 28 "Terreno Mapeado" (Recebidos)
    // - 14 "Enviado - Parceiro" (Recebidos)
    // - 11 "Enviado - Parceiro 2" (Recebidos)
    // Total Recebidos = 28 + 14 + 11 = 53
    // - 1 "Qualificado" (Qualificados)
    // Total Ativos = 53 + 1 = 54
    // Total Referência = 54 + 64 = 118
    const mockTerrenosAtiva: ItemFunilAtivaInput[] = [
      ...Array.from({ length: 64 }, (_, i) => ({
        id: `desc-${i}`,
        fase: 'Descartado',
        fase_anterior: 'Enviado - Parceiro',
        municipio: 'Londrina',
      })),
      ...Array.from({ length: 28 }, (_, i) => ({
        id: `map-${i}`,
        fase: 'Terreno Mapeado',
        municipio: 'Londrina',
      })),
      ...Array.from({ length: 14 }, (_, i) => ({
        id: `env1-${i}`,
        fase: 'Enviado - Parceiro',
        municipio: 'Cambé',
      })),
      ...Array.from({ length: 11 }, (_, i) => ({
        id: `env2-${i}`,
        fase: 'Enviado - Parceiro 2',
        municipio: 'Ibiporã',
      })),
      {
        id: 'qual-1',
        fase: 'Qualificado',
        municipio: 'Londrina',
      },
    ]

    it('classifica corretamente itens em Recebidos, Qualificados e Descartados', () => {
      expect(classificarEtapaFunilProspeccaoAtiva({ id: '1', fase: 'Terreno Mapeado' })).toBe(
        'Recebidos',
      )
      expect(classificarEtapaFunilProspeccaoAtiva({ id: '2', fase: 'Enviado - Parceiro' })).toBe(
        'Recebidos',
      )
      expect(classificarEtapaFunilProspeccaoAtiva({ id: '3', fase: 'Enviado - Parceiro 2' })).toBe(
        'Recebidos',
      )
      expect(classificarEtapaFunilProspeccaoAtiva({ id: '4', fase: 'Qualificado' })).toBe(
        'Qualificados',
      )
      expect(classificarEtapaFunilProspeccaoAtiva({ id: '5', fase: 'Descartado' })).toBe(
        'Descartados',
      )
      expect(classificarEtapaFunilProspeccaoAtiva({ id: '6', fase: 'Descarte (Enviado)' })).toBe(
        'Descartados',
      )
    })

    it('reconhece itens promovidos ao pipeline ou recuperados via reciclagem como Qualificados', () => {
      expect(
        classificarEtapaFunilProspeccaoAtiva({
          id: '7',
          fase: 'Terreno Mapeado',
          promovido_pipeline_id: 'pip-123',
        }),
      ).toBe('Qualificados')

      expect(
        classificarEtapaFunilProspeccaoAtiva({
          id: '8',
          fase: 'Terreno Mapeado',
          passou_reciclagem: true,
          historico_reciclagem: [{ acao: 'qualificar' }],
        }),
      ).toBe('Qualificados')
    })

    it('calcula o funil da Prospecção Ativa refletindo os números reais: 53 Recebidos, 1 Qualificado, 64 Descartados e Total 118', () => {
      expect(mockTerrenosAtiva.length).toBe(118)

      const resultado = calcularFunilProspeccaoAtiva(mockTerrenosAtiva)

      expect(resultado.recebidos).toBe(53)
      expect(resultado.qualificados).toBe(1)
      expect(resultado.descartados).toBe(64)
      expect(resultado.totalAtivos).toBe(54)
      expect(resultado.totalReferencia).toBe(118)
    })

    it('mantém as frentes Pipeline e Prospecção Web com exclusão de descartados inalterada', () => {
      // Funil padrão do pipeline continua excluindo descartados
      const itensComDescarte = [
        ...mockTerrenos,
        {
          id: 'desc-extra',
          titulo: 'Descarte',
          fase: 'Descarte (Sem Contato)',
          created: '2026-03-01',
          ano_criacao: 2026,
          mes_criacao: 3,
        } as unknown as Terreno,
      ]

      const etapas = agruparTerrenosPorEtapaFunil(itensComDescarte)
      // Nenhuma das 5 etapas ativas do pipeline deve incluir o descarte
      const somaAtivos =
        etapas.Recebidos.length +
        etapas.Qualificados.length +
        etapas.Estudo.length +
        etapas.Proposta.length +
        etapas.Contrato.length

      // Verifica se o descarte extra não foi para nenhuma etapa ativa
      const encontrouDescarte = Object.values(etapas)
        .flat()
        .some((t) => t.id === 'desc-extra')
      expect(encontrouDescarte).toBe(false)
      // entram nas 5 etapas só os não descartados que estão numa coluna do funil
      // (Pré-Qualificação não é degrau do funil geral: ver "identifica a etapa atual")
      const esperados = mockTerrenos.filter(
        (t) => !isFaseDescarte(t.fase) && t.fase !== 'Pré-Qualificação',
      ).length
      expect(somaAtivos).toBe(esperados)
    })
  })

  describe('Funil de Progressão da Prospecção Ativa (Nova Funcionalidade)', () => {
    it('calcula os degraus de progressão cumulativos corretamente', () => {
      const mockItems = [
        {
          id: '1',
          titulo: 'Terreno 1',
          fase: 'Terreno Mapeado',
          created: '2026-01-01',
        },
        {
          id: '2',
          titulo: 'Terreno 2',
          fase: 'Enviado - Parceiro',
          parceiro_1_data_envio: '2026-01-02',
          created: '2026-01-01',
        },
        {
          id: '3',
          titulo: 'Terreno 3',
          fase: 'Enviado - Parceiro 2',
          parceiro_1_data_envio: '2026-01-02',
          parceiro_2_nome: 'Imobiliária Beta',
          created: '2026-01-01',
        },
        {
          id: '4',
          titulo: 'Terreno 4',
          fase: 'Qualificado',
          terreno_qualificado: 'Sim',
          created: '2026-01-01',
        },
        {
          id: '5',
          titulo: 'Terreno 5',
          fase: 'Descartado',
          descartado_definitivo: true,
          motivo_descarte: 'Valor do terreno',
          created: '2026-01-01',
        },
      ]

      const resultado = calcularFunilProgressaoAtiva(mockItems)

      expect(resultado.totalCadastrados).toBe(5)
      expect(resultado.totalEmAndamento).toBe(4)
      expect(resultado.totalDescartados).toBe(1)

      const dCadastrados = resultado.degraus.find((d) => d.key === 'cadastrados')!
      const dEnv1 = resultado.degraus.find((d) => d.key === 'enviado_parceiro')!
      const dEnv2 = resultado.degraus.find((d) => d.key === 'enviado_parceiro_2')!
      const dQualif = resultado.degraus.find((d) => d.key === 'qualificado')!
      const dDesc = resultado.degraus.find((d) => d.key === 'descartados')!

      expect(dCadastrados.count).toBe(5)
      expect(dCadastrados.pctCadastrados).toBe(100)

      // Terrenos 2, 3 e 4 (qualificado implica passagem) chegaram a enviado parceiro
      expect(dEnv1.count).toBe(3)
      // Terreno 3 chegou a enviado parceiro 2
      expect(dEnv2.count).toBe(1)
      // Terreno 4 qualificado
      expect(dQualif.count).toBe(1)
      // Terreno 5 descartado
      expect(dDesc.count).toBe(1)
    })

    it('preserva integridade das funções preexistentes do funil geral e pipeline', () => {
      // 1. Funil Ativa preexistente do Funil Geral
      const itensAtiva = [
        { id: '1', fase: 'Terreno Mapeado' },
        { id: '2', fase: 'Qualificado' },
        { id: '3', fase: 'Descartado' },
      ]
      const resAtiva = calcularFunilProspeccaoAtiva(itensAtiva)
      expect(resAtiva.recebidos).toBe(1)
      expect(resAtiva.qualificados).toBe(1)
      expect(resAtiva.descartados).toBe(1)
      expect(resAtiva.totalReferencia).toBe(3)
      expect(resAtiva.totalAtivos).toBe(2)

      // 2. Classificação de estágio do funil horizontal
      expect(classificarEstagioTerreno(mockTerrenos[0])).toBeGreaterThanOrEqual(0)
    })

    it('suporta múltiplos anos e meses para o funil considerando última movimentação e fallback cadastro', () => {
      const t1 = {
        id: 't-1',
        titulo: 'Terreno 1',
        fase: 'Recebimento',
        created: '2025-06-15T10:00:00Z',
      } as Terreno
      const t2 = {
        id: 't-2',
        titulo: 'Terreno 2',
        fase: 'Qualificação',
        created: '2025-01-10T10:00:00Z',
      } as Terreno
      const t3 = {
        id: 't-3',
        titulo: 'Terreno 3',
        fase: 'Estudo de Implantação',
        created: '2024-11-20T10:00:00Z',
      } as Terreno

      // t3 teve última movimentação em 2026-03
      const historicos: HistoricoFase[] = [
        {
          id: 'h-1',
          terreno: 't-3',
          fase_anterior: 'Qualificação',
          fase_nova: 'Estudo de Implantação',
          created: '2026-03-02T14:00:00Z',
        } as HistoricoFase,
      ]

      const mapa = construirMapaUltimaMovimentacao(historicos)

      // Sem filtro (anos=[], meses=[]) -> todos passam
      expect(terrenoPertenceAosAnosMeses(t1, [], [], mapa)).toBe(true)
      expect(terrenoPertenceAosAnosMeses(t2, [], [], mapa)).toBe(true)
      expect(terrenoPertenceAosAnosMeses(t3, [], [], mapa)).toBe(true)

      // Filtro 2025 + 2026 -> t1 (2025), t2 (2025), t3 (2026 pela última movimentação) passam
      expect(terrenoPertenceAosAnosMeses(t1, ['2025', '2026'], [], mapa)).toBe(true)
      expect(terrenoPertenceAosAnosMeses(t2, ['2025', '2026'], [], mapa)).toBe(true)
      expect(terrenoPertenceAosAnosMeses(t3, ['2025', '2026'], [], mapa)).toBe(true)

      // Filtro apenas 2026 -> t1 e t2 ficam de fora, t3 passa
      expect(terrenoPertenceAosAnosMeses(t1, ['2026'], [], mapa)).toBe(false)
      expect(terrenoPertenceAosAnosMeses(t2, ['2026'], [], mapa)).toBe(false)
      expect(terrenoPertenceAosAnosMeses(t3, ['2026'], [], mapa)).toBe(true)

      // Filtro por meses '01' e '03' -> t2 (mês 01) e t3 (mês 03 pela movimentação) passam; t1 (mês 06) fica fora
      expect(terrenoPertenceAosAnosMeses(t1, [], ['01', '03'], mapa)).toBe(false)
      expect(terrenoPertenceAosAnosMeses(t2, [], ['01', '03'], mapa)).toBe(true)
      expect(terrenoPertenceAosAnosMeses(t3, [], ['01', '03'], mapa)).toBe(true)
    })
  })
})
