import * as XLSX from 'xlsx'
import {
  FASES,
  MOTIVOS_DESCARTE_QUALIFICACAO,
  MOTIVOS_DESCARTE_ESTUDO,
  MOTIVOS_DESCARTE_PROPOSTA,
  MOTIVOS_DESCARTE_CONTRATO,
  FORMATOS_PAGAMENTO_PROPOSTA,
  FORMATOS_GARANTIA_CAIXA,
} from '@/types/terreno'

export interface ParsedHistoricoEntry {
  fase_anterior: string
  fase_nova: string
  created?: string
}

export interface ParsedTerrenoRow {
  // Campos obrigatórios no PocketBase
  titulo: string
  corretor_nome: string
  endereco: string
  fase: string

  // Outros campos do schema
  corretor_empresa?: string
  corretor_email?: string
  telefone?: string
  area_parana?: boolean
  cidade?: string
  estado?: string
  area_m2?: number
  preco?: number
  condicao_negociacao?: string[]
  descricao?: string
  prioridade?: 'Alta' | 'Média' | 'Baixa'
  origem_lead?: string
  primeira_vez?: 'Sim' | 'Não'
  cidade_estrategica?: 'Sim' | 'Não'
  zoneamento?: string
  max_pavimentos?: string
  condicao_comercial?: string
  area_liquida_minima?: 'Sim' | 'Não'
  area_liquida_obs?: string
  topografia?: string
  entorno?: string
  infra_nao_incidente?: string
  valor_medio_regiao?: number
  documentacao_completa?: 'Sim' | 'Não'
  qualificacao_resultado?: 'Pré-Qualificado' | 'Desqualificado'
  observacao?: string
  descartado_em?: string
  data_descarte?: string
  fase_origem_descarte?: string
  motivo_descarte?: string

  // Fases específicas
  viabilidade_previa?: string
  num_uh?: number
  valor_venda_medio_blendi?: number
  custo_obra_m2?: number
  margem_liquida_percentual?: number
  data_solicitacao_viabilidade_concessionarias?: string
  pasta_servidor_onedrive?: string
  terreno_qualificado?: 'Sim' | 'Não'
  motivo_descarte_qualificacao?: string

  data_envio_estudo?: string
  data_entrega_estudo?: string
  tipologia?: string
  link_trello?: string
  estudo_aprovado?: 'Sim' | 'Não'
  motivo_descarte_estudo?: string

  data_envio_proposta?: string
  valor_proposta?: number
  valor_m2_terreno?: number
  formato_pagamento?: string[]
  ticket_medio_proprietario?: number
  ticket_medio_blendi?: number
  vgv_empreendimento_blendi?: number
  proposta_aceita?: 'Sim' | 'Não'
  motivo_descarte_proposta?: string

  data_envio_proprietario?: string
  data_assinatura_contrato?: string
  formato_garantia_caixa?: string[]
  percentual_vgv?: number
  valor_proposta_contrato?: number
  contrato_assinado?: 'Sim' | 'Não'
  motivo_descarte_contrato?: string

  resumo_negocio_fechado?: string
  percentual_permuta?: number
  formato_garantia?: string
  valor_final_terreno?: number
  valor_final_m2?: number
  valor_final_proposta_negocio?: number

  // Histórico
  historico_fases_iniciais?: ParsedHistoricoEntry[]
}

export interface AppFieldDefinition {
  key: keyof ParsedTerrenoRow
  label: string
  category: string
  required?: boolean
  type: 'text' | 'number' | 'date' | 'select' | 'multiselect' | 'bool' | 'url' | 'email'
  aliases: string[]
}

export const APP_FIELDS: AppFieldDefinition[] = [
  // Essenciais
  {
    key: 'titulo',
    label: 'Título / Nome do Terreno',
    category: 'Essencial',
    required: true,
    type: 'text',
    aliases: [
      'titulo',
      'title',
      'nome_do_terreno',
      'terreno',
      'card_title',
      'nome',
      'identificacao',
      'identificacao_do_terreno',
      'localizacao_titulo',
    ],
  },
  {
    key: 'corretor_nome',
    label: 'Nome do Corretor / Responsável',
    category: 'Essencial',
    required: true,
    type: 'text',
    aliases: [
      'corretor_nome',
      'corretor',
      'nome_do_corretor',
      'nome_completo_do_corretor',
      'responsavel',
      'contato_nome',
      'proprietario_corretor',
      'assignee',
      'assignees',
      'criador',
    ],
  },
  {
    key: 'endereco',
    label: 'Endereço / Logradouro',
    category: 'Essencial',
    required: true,
    type: 'text',
    aliases: [
      'endereco',
      'endereco_completo',
      'logradouro',
      'rua',
      'localizacao',
      'bairro_endereco',
      'address',
    ],
  },
  {
    key: 'fase',
    label: 'Fase Atual (Pipefy)',
    category: 'Essencial',
    required: true,
    type: 'select',
    aliases: [
      'current_phase',
      'fase_atual',
      'fase',
      'phase',
      'etapa',
      'status',
      'etapa_atual',
      'current_phase_name',
    ],
  },
  {
    key: 'data_descarte',
    label: 'Criado em / Data',
    category: 'Descarte',
    type: 'date',
    aliases: [
      'data_descarte',
      'descartado_em',
      'data_de_descarte',
      'data_desqualificacao',
      'discarded_at',
      'finished_at',
      'criado_em',
      'criado em',
      'created',
      'created_at',
    ],
  },
  {
    key: 'cidade',
    label: 'Cidade',
    category: 'Localização',
    type: 'text',
    aliases: ['cidade', 'municipio', 'cidade_do_terreno', 'localidade', 'city'],
  },
  {
    key: 'estado',
    label: 'Estado (UF)',
    category: 'Localização',
    type: 'text',
    aliases: ['estado', 'uf', 'uf_estado', 'sigla_uf', 'state'],
  },
  {
    key: 'area_parana',
    label: 'Área no Paraná?',
    category: 'Localização',
    type: 'bool',
    aliases: ['area_parana', 'area_localizada_no_parana', 'parana', 'no_parana', 'pr'],
  },
  {
    key: 'area_m2',
    label: 'Área Total (m²)',
    category: 'Dimensões & Valor',
    type: 'number',
    aliases: [
      'area_m2',
      'area_total_m2',
      'area_total',
      'area_m',
      'metragem',
      'area',
      'area_terreno_m2',
      'tamanho_m2',
    ],
  },
  {
    key: 'preco',
    label: 'Preço / Valor Solicitado (R$)',
    category: 'Dimensões & Valor',
    type: 'number',
    aliases: [
      'coluna_bj',
      'coluna bj',
      'bj',
      'preco',
      'valor_do_terreno',
      'valor_terreno',
      'valor_solicitado',
      'valor',
      'preco_venda',
      'valor_total',
      'price',
    ],
  },
  {
    key: 'corretor_empresa',
    label: 'Empresa / Imobiliária',
    category: 'Contato',
    type: 'text',
    aliases: [
      'corretor_empresa',
      'empresa',
      'imobiliaria',
      'empresa_do_corretor',
      'imobiliaria_parceira',
    ],
  },
  {
    key: 'corretor_email',
    label: 'E-mail do Corretor',
    category: 'Contato',
    type: 'email',
    aliases: ['corretor_email', 'email', 'e_mail', 'email_do_corretor', 'contato_email', 'e-mail'],
  },
  {
    key: 'telefone',
    label: 'Telefone / WhatsApp',
    category: 'Contato',
    type: 'text',
    aliases: [
      'telefone',
      'celular',
      'whatsapp',
      'fone',
      'telefone_corretor',
      'telefone_do_corretor',
      'telefone_celular_do_parceiro',
      'telefone___celular_do_parceiro',
      'phone',
    ],
  },
  {
    key: 'prioridade',
    label: 'Prioridade',
    category: 'Geral',
    type: 'select',
    aliases: ['prioridade', 'priority', 'nivel_de_prioridade', 'urgencia'],
  },
  {
    key: 'descricao',
    label: 'Descrição / Detalhes',
    category: 'Geral',
    type: 'text',
    aliases: [
      'descricao',
      'descricao_complementar',
      'observacoes_gerais',
      'detalhes',
      'resumo',
      'description',
    ],
  },
  {
    key: 'condicao_negociacao',
    label: 'Condição de Negociação (Múltipla)',
    category: 'Geral',
    type: 'multiselect',
    aliases: [
      'condicao_negociacao',
      'condicao_de_negociacao',
      'condicao_comercial_sugerida',
      'condicao_comercial',
      'condicoes_de_pagamento',
      'negociacao',
    ],
  },
  {
    key: 'origem_lead',
    label: 'Origem do Lead',
    category: 'Pré-Qualificação',
    type: 'text',
    aliases: ['origem_lead', 'origem_do_lead', 'origem', 'canal_de_entrada', 'source'],
  },
  {
    key: 'primeira_vez',
    label: 'Primeira Vez na Empresa?',
    category: 'Pré-Qualificação',
    type: 'select',
    aliases: ['primeira_vez', 'primeira_vez_do_terreno_na_blendi', 'primeira_vez_blendi'],
  },
  {
    key: 'cidade_estrategica',
    label: 'Cidade Estratégica?',
    category: 'Pré-Qualificação',
    type: 'select',
    aliases: [
      'cidade_estrategica',
      'cidade_esta_nas_cidades_listadas_no_planejamento_estrategico',
      'planejamento_estrategico',
    ],
  },
  {
    key: 'zoneamento',
    label: 'Zoneamento',
    category: 'Pré-Qualificação',
    type: 'text',
    aliases: ['zoneamento', 'qual_zoneamento', 'zona_zoneamento', 'zona'],
  },
  {
    key: 'max_pavimentos',
    label: 'Máximo de Pavimentos',
    category: 'Pré-Qualificação',
    type: 'text',
    aliases: ['max_pavimentos', 'numero_maximo_de_pavimentos', 'pavimentos', 'gabarito'],
  },
  {
    key: 'area_liquida_minima',
    label: 'Área Líquida Mínima?',
    category: 'Pré-Qualificação',
    type: 'select',
    aliases: ['area_liquida_minima', 'area_liquida_minima_sim_nao'],
  },
  {
    key: 'area_liquida_obs',
    label: 'Área Líquida (Obs/Metragem)',
    category: 'Pré-Qualificação',
    type: 'text',
    aliases: ['area_liquida_obs', 'obs_qual_a_area_liquida', 'area_liquida'],
  },
  {
    key: 'topografia',
    label: 'Topografia',
    category: 'Pré-Qualificação',
    type: 'text',
    aliases: ['topografia', 'topografia_informada', 'relevo'],
  },
  {
    key: 'entorno',
    label: 'Entorno',
    category: 'Pré-Qualificação',
    type: 'text',
    aliases: ['entorno', 'entorno_do_terreno', 'vizinhanca'],
  },
  {
    key: 'infra_nao_incidente',
    label: 'Infraestrutura Não Incidente',
    category: 'Pré-Qualificação',
    type: 'text',
    aliases: ['infra_nao_incidente', 'infraestrutura_nao_incidente', 'infra_incidente'],
  },
  {
    key: 'valor_medio_regiao',
    label: 'Valor Médio da Região (R$)',
    category: 'Pré-Qualificação',
    type: 'number',
    aliases: [
      'valor_medio_regiao',
      'valor_medio_apartamentos_da_regiao_im',
      'valor_medio_regiao_im',
      'ticket_regiao',
    ],
  },
  {
    key: 'documentacao_completa',
    label: 'Documentação Completa?',
    category: 'Pré-Qualificação',
    type: 'select',
    aliases: ['documentacao_completa', 'documentacao_esta_completa', 'doc_completa'],
  },
  {
    key: 'qualificacao_resultado',
    label: 'Resultado Pré-Qualificação',
    category: 'Pré-Qualificação',
    type: 'select',
    aliases: ['qualificacao_resultado', 'o_terreno_esta', 'resultado_pre_qualificacao'],
  },
  {
    key: 'observacao',
    label: 'Observações de Pré-Qualificação',
    category: 'Pré-Qualificação',
    type: 'text',
    aliases: ['observacao', 'observacoes', 'obs', 'notas', 'comentarios'],
  },
  // Descarte
  {
    key: 'data_descarte',
    label: 'Data de Descarte',
    category: 'Descarte',
    type: 'date',
    aliases: [
      'data_descarte',
      'descartado_em',
      'data_de_descarte',
      'data_desqualificacao',
      'discarded_at',
      'finished_at',
    ],
  },
  {
    key: 'motivo_descarte',
    label: 'Motivo de Descarte (Geral)',
    category: 'Descarte',
    type: 'text',
    aliases: [
      'motivo_descarte',
      'motivo_para_descarte',
      'motivo_do_descarte',
      'motivo_desqualificacao',
      'motivo_perda',
      'motivo_de_descarte',
      'razao_descarte',
    ],
  },
  {
    key: 'fase_origem_descarte',
    label: 'Fase Origem do Descarte',
    category: 'Descarte',
    type: 'text',
    aliases: [
      'fase_origem_descarte',
      'etapa_origem_descarte',
      'fase_de_origem',
      'fase_anterior_ao_descarte',
    ],
  },
  // Qualificação
  {
    key: 'viabilidade_previa',
    label: 'Viabilidade Prévia',
    category: 'Qualificação',
    type: 'text',
    aliases: ['viabilidade_previa', 'estudo_de_viabilidade_previa'],
  },
  {
    key: 'num_uh',
    label: 'Número de UH',
    category: 'Qualificação',
    type: 'number',
    aliases: ['num_uh', 'n_de_uh', 'numero_de_uh', 'uhs', 'unidades'],
  },
  {
    key: 'valor_venda_medio_blendi',
    label: 'Valor Venda Médio Blendi (R$)',
    category: 'Qualificação',
    type: 'number',
    aliases: ['valor_venda_medio_blendi', 'valor_de_venda_medio_visao_blendi'],
  },
  {
    key: 'custo_obra_m2',
    label: 'Custo Obra m² (R$)',
    category: 'Qualificação',
    type: 'number',
    aliases: ['custo_obra_m2', 'custo_de_obra_por_m2', 'custo_obra'],
  },
  {
    key: 'margem_liquida_percentual',
    label: 'Margem Líquida (%)',
    category: 'Qualificação',
    type: 'number',
    aliases: ['margem_liquida_percentual', 'margem_liquida'],
  },
  {
    key: 'data_solicitacao_viabilidade_concessionarias',
    label: 'Data Solicitação Concessionárias',
    category: 'Qualificação',
    type: 'date',
    aliases: [
      'data_solicitacao_viabilidade_concessionarias',
      'data_de_solicitacao_das_viabilidades_das_concessionarias',
    ],
  },
  {
    key: 'pasta_servidor_onedrive',
    label: 'Pasta Servidor / OneDrive',
    category: 'Qualificação',
    type: 'text',
    aliases: ['pasta_servidor_onedrive', 'pasta_no_servidor_onedrive', 'link_onedrive'],
  },
  {
    key: 'terreno_qualificado',
    label: 'Terreno Qualificado?',
    category: 'Qualificação',
    type: 'select',
    aliases: ['terreno_qualificado', 'qualificado_sim_nao'],
  },
  {
    key: 'motivo_descarte_qualificacao',
    label: 'Motivo Descarte (Qualificação)',
    category: 'Qualificação',
    type: 'select',
    aliases: [
      'motivo_descarte_qualificacao',
      'motivo_do_descarte_da_qualificacao',
      'motivo_qualificacao',
    ],
  },
  // Estudo de Implantação
  {
    key: 'data_envio_estudo',
    label: 'Data Envio Estudo',
    category: 'Estudo de Implantação',
    type: 'date',
    aliases: ['data_envio_estudo', 'data_de_envio_do_estudo'],
  },
  {
    key: 'data_entrega_estudo',
    label: 'Data Entrega Estudo',
    category: 'Estudo de Implantação',
    type: 'date',
    aliases: ['data_entrega_estudo', 'data_de_entrega_do_estudo'],
  },
  {
    key: 'tipologia',
    label: 'Tipologia do Produto',
    category: 'Estudo de Implantação',
    type: 'text',
    aliases: ['tipologia', 'tipologia_do_produto'],
  },
  {
    key: 'link_trello',
    label: 'Link Trello',
    category: 'Estudo de Implantação',
    type: 'url',
    aliases: ['link_trello', 'card_trello', 'trello'],
  },
  {
    key: 'estudo_aprovado',
    label: 'Estudo Aprovado?',
    category: 'Estudo de Implantação',
    type: 'select',
    aliases: ['estudo_aprovado', 'estudo_de_implantacao_aprovado'],
  },
  {
    key: 'motivo_descarte_estudo',
    label: 'Motivo Descarte (Estudo)',
    category: 'Estudo de Implantação',
    type: 'select',
    aliases: ['motivo_descarte_estudo', 'motivo_do_descarte_do_estudo'],
  },
  // Proposta
  {
    key: 'data_envio_proposta',
    label: 'Data Envio Proposta',
    category: 'Proposta',
    type: 'date',
    aliases: ['data_envio_proposta', 'data_de_envio_da_proposta'],
  },
  {
    key: 'valor_proposta',
    label: 'Valor Proposta (R$)',
    category: 'Proposta',
    type: 'number',
    aliases: ['valor_proposta', 'valor_da_proposta', 'proposta_valor'],
  },
  {
    key: 'valor_m2_terreno',
    label: 'Valor m² Terreno Proposta (R$)',
    category: 'Proposta',
    type: 'number',
    aliases: ['valor_m2_terreno', 'valor_do_m2_do_terreno', 'valor_m2'],
  },
  {
    key: 'formato_pagamento',
    label: 'Formato de Pagamento (Múltiplo)',
    category: 'Proposta',
    type: 'multiselect',
    aliases: ['formato_pagamento', 'formato_de_pagamento_da_proposta', 'forma_de_pagamento'],
  },
  {
    key: 'ticket_medio_proprietario',
    label: 'Ticket Médio Proprietário (R$)',
    category: 'Proposta',
    type: 'number',
    aliases: ['ticket_medio_proprietario', 'ticket_medio_visao_proprietario'],
  },
  {
    key: 'ticket_medio_blendi',
    label: 'Ticket Médio Blendi (R$)',
    category: 'Proposta',
    type: 'number',
    aliases: ['ticket_medio_blendi', 'ticket_medio_visao_blendi'],
  },
  {
    key: 'vgv_empreendimento_blendi',
    label: 'VGV Empreendimento Blendi (R$)',
    category: 'Proposta',
    type: 'number',
    aliases: ['vgv_empreendimento_blendi', 'vgv_estimado_blendi', 'vgv_total', 'vgv'],
  },
  {
    key: 'proposta_aceita',
    label: 'Proposta Aceita?',
    category: 'Proposta',
    type: 'select',
    aliases: ['proposta_aceita', 'proposta_foi_aceita'],
  },
  {
    key: 'motivo_descarte_proposta',
    label: 'Motivo Descarte (Proposta)',
    category: 'Proposta',
    type: 'select',
    aliases: ['motivo_descarte_proposta', 'motivo_do_descarte_da_proposta'],
  },
  // Contrato
  {
    key: 'data_envio_proprietario',
    label: 'Data Envio ao Proprietário',
    category: 'Contrato',
    type: 'date',
    aliases: ['data_envio_proprietario', 'data_de_envio_ao_proprietario'],
  },
  {
    key: 'data_assinatura_contrato',
    label: 'Data Assinatura Contrato',
    category: 'Contrato',
    type: 'date',
    aliases: ['data_assinatura_contrato', 'data_de_assinatura_do_contrato'],
  },
  {
    key: 'formato_garantia_caixa',
    label: 'Formato Garantia Caixa (Múltiplo)',
    category: 'Contrato',
    type: 'multiselect',
    aliases: ['formato_garantia_caixa', 'garantia_caixa', 'formato_de_garantia', 'garantias_caixa'],
  },
  {
    key: 'percentual_vgv',
    label: 'Percentual do VGV (%)',
    category: 'Contrato',
    type: 'number',
    aliases: ['percentual_vgv', 'percentual_do_vgv'],
  },
  {
    key: 'valor_proposta_contrato',
    label: 'Valor Proposta no Contrato (R$)',
    category: 'Contrato',
    type: 'number',
    aliases: ['valor_proposta_contrato', 'valor_da_proposta_no_contrato'],
  },
  {
    key: 'contrato_assinado',
    label: 'Contrato Assinado?',
    category: 'Contrato',
    type: 'select',
    aliases: ['contrato_assinado', 'contrato_foi_assinado'],
  },
  {
    key: 'motivo_descarte_contrato',
    label: 'Motivo Descarte (Contrato)',
    category: 'Contrato',
    type: 'select',
    aliases: ['motivo_descarte_contrato', 'motivo_do_descarte_do_contrato'],
  },
  // Negócio Fechado
  {
    key: 'resumo_negocio_fechado',
    label: 'Resumo do Negócio Fechado',
    category: 'Negócio Fechado',
    type: 'text',
    aliases: ['resumo_negocio_fechado', 'resumo_do_fechamento'],
  },
  {
    key: 'percentual_permuta',
    label: 'Percentual de Permuta (%)',
    category: 'Negócio Fechado',
    type: 'number',
    aliases: ['percentual_permuta', 'percentual_de_permuta'],
  },
  {
    key: 'formato_garantia',
    label: 'Formato de Garantia Final',
    category: 'Negócio Fechado',
    type: 'text',
    aliases: ['formato_garantia', 'garantia_final'],
  },
  {
    key: 'valor_final_terreno',
    label: 'Valor Final Terreno (R$)',
    category: 'Negócio Fechado',
    type: 'number',
    aliases: ['valor_final_terreno', 'valor_final_negociado'],
  },
  {
    key: 'valor_final_m2',
    label: 'Valor Final m² (R$)',
    category: 'Negócio Fechado',
    type: 'number',
    aliases: ['valor_final_m2', 'valor_final_do_m2'],
  },
  {
    key: 'valor_final_proposta_negocio',
    label: 'Valor Final Proposta Negócio (R$)',
    category: 'Negócio Fechado',
    type: 'number',
    aliases: ['valor_final_proposta_negocio', 'valor_fechamento'],
  },
]

// Normalização de chaves para comparação
export function normalizeKey(str: string): string {
  return str
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
}

/**
 * Sugere o melhor campo do app para uma dada coluna do arquivo Excel.
 * Se columnIndex for 61 (Coluna BJ, 62ª coluna da planilha), mapeia com prioridade máxima para 'preco'.
 */
export function autoSuggestField(
  columnHeader: string,
  columnIndex?: number,
): keyof ParsedTerrenoRow | null {
  // Coluna BJ do Excel (0-indexed 61 -> 62ª coluna) tem prioridade máxima absoluta para o campo 'preco'
  if (columnIndex === 61) {
    return 'preco'
  }

  const norm = normalizeKey(columnHeader)
  if (!norm) return null

  // 1. Match exato na chave
  const directMatch = APP_FIELDS.find((f) => f.key === norm)
  if (directMatch) return directMatch.key

  // 2. Match em aliases
  for (const field of APP_FIELDS) {
    if (field.aliases.some((alias) => normalizeKey(alias) === norm)) {
      return field.key
    }
  }

  // 3. Match parcial por inclusão, priorizando correspondências mais específicas
  // Para o campo 'preco', só faz match parcial se mencionar especificamente 'valor do terreno'
  // evitando capturar indevidamente outras colunas de valor (ex: valor da proposta, vgv, etc.)
  for (const field of APP_FIELDS) {
    if (field.key === 'preco') {
      if (
        norm.includes('valor_do_terreno') ||
        norm.includes('valor_terreno') ||
        norm.includes('preco_do_terreno') ||
        norm.includes('preco_terreno')
      ) {
        return 'preco'
      }
      continue
    }

    if (
      field.aliases.some(
        (alias) => norm.includes(normalizeKey(alias)) || normalizeKey(alias).includes(norm),
      )
    ) {
      return field.key
    }
  }

  // Fallback geral de 'preco' apenas se a coluna contiver "valor" ou "preco" e não tiver sido capturada por outro campo específico
  if (norm.includes('valor') || norm.includes('preco') || norm.includes('price')) {
    return 'preco'
  }

  return null
}

// Converte valores numéricos de forma robusta, com suporte completo ao formato de moeda brasileira (BRL)
// Normaliza o campo Área Total (m²) segundo a regra validada pelo usuário:
// - Ponto seguido de EXATAMENTE 3 dígitos e nada depois = separador de milhar -> remover o ponto ("7.094" -> 7094; "11.071" -> 11071; "1.234.567" -> 1234567).
// - Qualquer outro caso com ponto = decimal ("23555.59" -> 23555.59; "4035.83" -> 4035.83; "10.5" -> 10.5).
// - Número puro sem ponto fica como está ("173337" -> 173337).
// - Vírgula como decimal também deve ser tratada ("4035,83" -> 4035.83).
export function parseArea(val: unknown, fallbackIfEmpty?: number): number | undefined {
  if (val === undefined || val === null || val === '') {
    return fallbackIfEmpty !== undefined ? fallbackIfEmpty : undefined
  }
  if (typeof val === 'number') {
    return isNaN(val) ? (fallbackIfEmpty !== undefined ? fallbackIfEmpty : undefined) : val
  }
  const str = String(val).trim()
  if (!str) return fallbackIfEmpty !== undefined ? fallbackIfEmpty : undefined

  if (/^[-–—\s]+$/.test(str)) {
    return 0
  }

  // Remove espaços, "m²", etc.
  let cleaned = str
    .replace(/[\u00A0\u1680\u180e\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\s]/g, '')
    .replace(/m²/gi, '')
    .replace(/m2/gi, '')
    .trim()

  if (!cleaned || /^[-–—]+$/.test(cleaned)) {
    return 0
  }

  // Se contiver tanto ponto quanto vírgula (ex: "1.234,56" ou "1,234.56")
  if (cleaned.includes('.') && cleaned.includes(',')) {
    const lastDot = cleaned.lastIndexOf('.')
    const lastComma = cleaned.lastIndexOf(',')
    if (lastComma > lastDot) {
      // Padrão brasileiro: "1.234,56" -> remove pontos e troca vírgula por ponto
      cleaned = cleaned.replace(/\./g, '').replace(',', '.')
    } else {
      // Padrão americano: "1,234.56" -> remove vírgulas
      cleaned = cleaned.replace(/,/g, '')
    }
    const n = parseFloat(cleaned)
    return isNaN(n) ? (fallbackIfEmpty !== undefined ? fallbackIfEmpty : undefined) : n
  }

  // Se contiver apenas vírgula (ex: "4035,83" ou "10,5")
  if (cleaned.includes(',')) {
    // Se for formato de milhar com vírgula (ex: 1,234,567 ou 7,094 sem decimais)
    if (/^-?\d{1,3}(,\d{3})+$/.test(cleaned)) {
      cleaned = cleaned.replace(/,/g, '')
    } else {
      cleaned = cleaned.replace(',', '.')
    }
    const n = parseFloat(cleaned)
    return isNaN(n) ? (fallbackIfEmpty !== undefined ? fallbackIfEmpty : undefined) : n
  }

  // Se contiver ponto(s):
  if (cleaned.includes('.')) {
    // Se forem múltiplos grupos de milhar com ponto (ex: "1.234.567")
    if (/^-?\d{1,3}(\.\d{3})+$/.test(cleaned)) {
      cleaned = cleaned.replace(/\./g, '')
      const n = parseFloat(cleaned)
      return isNaN(n) ? (fallbackIfEmpty !== undefined ? fallbackIfEmpty : undefined) : n
    }

    // Ponto seguido de EXATAMENTE 3 dígitos e nada depois = separador de milhar -> remover o ponto
    // ("7.094" -> 7094; "11.071" -> 11071)
    if (/^-?\d+\.\d{3}$/.test(cleaned)) {
      cleaned = cleaned.replace('.', '')
      const n = parseFloat(cleaned)
      return isNaN(n) ? (fallbackIfEmpty !== undefined ? fallbackIfEmpty : undefined) : n
    }

    // Qualquer outro caso com ponto = decimal ("23555.59" -> 23555.59; "4035.83" -> 4035.83; "10.5" -> 10.5)
    const n = parseFloat(cleaned)
    return isNaN(n) ? (fallbackIfEmpty !== undefined ? fallbackIfEmpty : undefined) : n
  }

  // Número puro sem ponto ("173337" -> 173337)
  const n = parseFloat(cleaned)
  return isNaN(n) ? (fallbackIfEmpty !== undefined ? fallbackIfEmpty : undefined) : n
}

// Converte valores numéricos de forma robusta, com suporte completo ao formato de moeda brasileira (BRL)
export function parseNumber(val: unknown, fallbackIfEmpty?: number): number | undefined {
  if (val === undefined || val === null || val === '') {
    return fallbackIfEmpty !== undefined ? fallbackIfEmpty : undefined
  }
  if (typeof val === 'number') {
    return isNaN(val) ? (fallbackIfEmpty !== undefined ? fallbackIfEmpty : undefined) : val
  }
  const str = String(val).trim()
  if (!str) return fallbackIfEmpty !== undefined ? fallbackIfEmpty : undefined

  // Trata traço/hífen isolado (ex: "-", "–", "—", "- ") vindo de planilhas
  if (/^[-–—\s]+$/.test(str)) {
    return 0
  }

  // Remove prefixo R$, espaços normais e não quebraveis (ex: \u00A0 vindo de Excel/HTML), m² e %
  const cleaned = str
    .replace(/R\$/gi, '')
    .replace(/[\u00A0\u1680\u180e\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\s]/g, '')
    .replace(/m²/gi, '')
    .replace(/%/g, '')
    .trim()

  if (!cleaned || /^[-–—]+$/.test(cleaned)) {
    return 0
  }

  // Se for apenas dígitos simples com ponto decimal único (ex: "2500000" ou "2500000.50")
  if (/^-?\d+(\.\d+)?$/.test(cleaned)) {
    const n = parseFloat(cleaned)
    return isNaN(n) ? (fallbackIfEmpty !== undefined ? fallbackIfEmpty : undefined) : n
  }

  // Se contiver tanto ponto quanto vírgula (ex: "2.500.000,00" ou "2,500,000.00")
  if (cleaned.includes('.') && cleaned.includes(',')) {
    const lastDot = cleaned.lastIndexOf('.')
    const lastComma = cleaned.lastIndexOf(',')

    if (lastComma > lastDot) {
      // Padrão brasileiro: "2.500.000,00" -> remove pontos e troca vírgula por ponto
      const normalized = cleaned.replace(/\./g, '').replace(',', '.')
      const n = parseFloat(normalized)
      return isNaN(n) ? (fallbackIfEmpty !== undefined ? fallbackIfEmpty : undefined) : n
    } else {
      // Padrão americano: "2,500,000.00" -> remove vírgulas
      const normalized = cleaned.replace(/,/g, '')
      const n = parseFloat(normalized)
      return isNaN(n) ? (fallbackIfEmpty !== undefined ? fallbackIfEmpty : undefined) : n
    }
  }

  // Se contiver apenas vírgula (ex: "2500000,50" ou "200,00")
  if (cleaned.includes(',')) {
    const normalized = cleaned.replace(',', '.')
    const n = parseFloat(normalized)
    return isNaN(n) ? (fallbackIfEmpty !== undefined ? fallbackIfEmpty : undefined) : n
  }

  // Se contiver múltiplos pontos de milhar sem vírgula (ex: "2.500.000")
  if (/^-?\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    const normalized = cleaned.replace(/\./g, '')
    const n = parseFloat(normalized)
    return isNaN(n) ? (fallbackIfEmpty !== undefined ? fallbackIfEmpty : undefined) : n
  }

  const n = parseFloat(cleaned)
  return isNaN(n) ? (fallbackIfEmpty !== undefined ? fallbackIfEmpty : undefined) : n
}

// Converte datas do Excel para YYYY-MM-DD
export function parseExcelDate(val: unknown): string | undefined {
  if (!val) return undefined
  if (val instanceof Date) {
    return isNaN(val.getTime()) ? undefined : val.toISOString().slice(0, 10)
  }
  if (typeof val === 'number') {
    const utcDays = Math.floor(val - 25569)
    const utcValue = utcDays * 86400
    const dateInfo = new Date(utcValue * 1000)
    if (!isNaN(dateInfo.getTime())) {
      return dateInfo.toISOString().slice(0, 10)
    }
  }
  const str = String(val).trim()
  if (!str) return undefined

  // 1. Já em ISO YYYY-MM-DD...
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.slice(0, 10)
  }

  // 2. Formato brasileiro DD/MM/AAAA ou DD-MM-AAAA
  const ddmmyyyy = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/)
  if (ddmmyyyy) {
    const day = ddmmyyyy[1].padStart(2, '0')
    const month = ddmmyyyy[2].padStart(2, '0')
    const year = ddmmyyyy[3]
    return `${year}-${month}-${day}`
  }

  // 3. Formato Date string (ex: "Thu Oct 06 2022 17:04:18 GMT+0000 (Coordinated Universal Time)")
  const d = new Date(str)
  if (!isNaN(d.getTime())) {
    return d.toISOString().slice(0, 10)
  }

  return undefined
}

// Valida URL
export function validateUrl(val: unknown): string | undefined {
  if (!val) return undefined
  const str = String(val).trim()
  if (!str) return undefined
  if (/^https?:\/\/.+/i.test(str)) {
    return str
  }
  return undefined
}

// Valida E-mail
export function validateEmail(val: unknown): string | undefined {
  if (!val) return undefined
  const str = String(val).trim()
  if (!str) return undefined
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str)) {
    return str
  }
  return undefined
}

// Normaliza Fase para os valores permitidos no schema
export function mapFase(rawFase: unknown): string {
  if (!rawFase) return 'Recebimento'
  const str = String(rawFase).trim()
  const lower = str.toLowerCase()

  // Decisão confirmada pelo usuário: todas as fases com prefixo "Descarte ..." caem na coluna/estágio 'Descarte'
  if (lower.startsWith('descarte') || lower === 'descarte') {
    return 'Descarte'
  }

  if (lower.includes('negocio fechado') || lower.includes('fechado') || lower.includes('ganho'))
    return 'Negócio Fechado'
  if (lower.includes('contrato')) return 'Contrato'
  if (lower.includes('proposta')) return 'Proposta'
  if (lower.includes('massa')) return 'Estudo de Implantação' // coluna Estudo de Massa removida
  if (lower.includes('estudo') || lower.includes('implantacao')) return 'Estudo de Implantação'
  if (lower.includes('pre-qualificacao') || lower.includes('pre qualificacao'))
    return 'Pré-Qualificação'
  if (lower.includes('qualificacao')) return 'Qualificação'
  if (
    lower.includes('recebimento') ||
    lower.includes('triagem') ||
    lower.includes('inbox') ||
    lower.includes('lead')
  )
    return 'Recebimento'

  const verbatim = FASES.find((f) => f.toLowerCase() === lower)
  if (verbatim) return verbatim

  return 'Recebimento'
}

// Mapeia Sim / Não
export function mapSimNao(val: unknown): 'Sim' | 'Não' | undefined {
  if (val === undefined || val === null || val === '') return undefined
  if (typeof val === 'boolean') return val ? 'Sim' : 'Não'
  const str = String(val).trim().toLowerCase()
  if (['sim', 's', 'yes', 'y', 'true', '1', 'positivo'].includes(str)) return 'Sim'
  if (['nao', 'não', 'n', 'no', 'false', '0', 'negativo'].includes(str)) return 'Não'
  return undefined
}

// Normaliza multiselect de formato_pagamento (Array de strings)
export function mapFormatoPagamentoArray(val: unknown): string[] {
  if (!val) return []
  const rawList = Array.isArray(val) ? val : String(val).split(/[,;/+]+/)
  const results: string[] = []

  for (const item of rawList) {
    const s = String(item).trim().toLowerCase()
    for (const valid of FORMATOS_PAGAMENTO_PROPOSTA) {
      if (s.includes(valid.toLowerCase()) && !results.includes(valid)) {
        results.push(valid)
      }
    }
  }
  return results
}

// Normaliza multiselect de formato_garantia_caixa (Array de strings)
export function mapFormatoGarantiaCaixaArray(val: unknown): string[] {
  if (!val) return []
  const rawList = Array.isArray(val) ? val : String(val).split(/[,;/+]+/)
  const results: string[] = []

  for (const item of rawList) {
    const s = String(item).trim().toLowerCase()
    for (const valid of FORMATOS_GARANTIA_CAIXA) {
      if (s.includes(valid.toLowerCase()) && !results.includes(valid)) {
        results.push(valid)
      }
    }
  }
  return results
}

// Motivos de descarte
export function mapMotivoQualificacao(val: unknown): string | undefined {
  if (!val) return undefined
  const str = String(val).trim()
  const lower = str.toLowerCase()
  for (const m of MOTIVOS_DESCARTE_QUALIFICACAO) {
    if (m.toLowerCase() === lower || lower.includes(m.toLowerCase())) return m
  }
  if (lower.includes('pagamento')) return 'Forma de pagamento'
  if (lower.includes('valor')) return 'Valor do terreno'
  if (lower.includes('geometria')) return 'Geometria do terreno'
  if (lower.includes('liquida')) return 'Área líquida'
  if (lower.includes('topografia')) return 'Topografia'
  if (lower.includes('infra')) return 'Infra não incidente'
  if (lower.includes('doc') || lower.includes('jurid')) return 'Documentação / Restrição jurídica'
  if (lower.includes('vgv') || lower.includes('50')) return 'VGV < R$ 50 milhões'
  if (lower.includes('londrina') || lower.includes('8 pav') || lower.includes('zc'))
    return 'ZC – 8 PAV Londrina'
  return 'Outros'
}

export function mapMotivoEstudo(val: unknown): string | undefined {
  if (!val) return undefined
  const str = String(val).trim()
  const lower = str.toLowerCase()
  for (const m of MOTIVOS_DESCARTE_ESTUDO) {
    if (m.toLowerCase() === lower || lower.includes(m.toLowerCase())) return m
  }
  if (lower.includes('inviavel') || lower.includes('tecnica'))
    return 'Estudo inviável / Inviabilidade técnica'
  if (lower.includes('construtivo') || lower.includes('potencial'))
    return 'Potencial construtivo insuficiente'
  if (lower.includes('custo') || lower.includes('obra'))
    return 'Custo de obra / infraestrutura elevado'
  if (lower.includes('ambiental') || lower.includes('topograf'))
    return 'Restrições ambientais / topográficas'
  return 'Outros'
}

export function mapMotivoProposta(val: unknown): string | undefined {
  if (!val) return undefined
  const str = String(val).trim()
  const lower = str.toLowerCase()
  for (const m of MOTIVOS_DESCARTE_PROPOSTA) {
    if (m.toLowerCase() === lower || lower.includes(m.toLowerCase())) return m
  }
  if (lower.includes('pagamento') || lower.includes('formato')) return 'Formato de pagamento'
  if (lower.includes('aporte') || lower.includes('lancamento')) return 'Aporte antes do lançamento'
  if (lower.includes('valor')) return 'Valor da proposta'
  if (lower.includes('concorrencia') || lower.includes('vendido'))
    return 'Vendido para concorrência'
  return 'Outros'
}

export function mapMotivoContrato(val: unknown): string | undefined {
  if (!val) return undefined
  const str = String(val).trim()
  const lower = str.toLowerCase()
  for (const m of MOTIVOS_DESCARTE_CONTRATO) {
    if (m.toLowerCase() === lower || lower.includes(m.toLowerCase())) return m
  }
  if (lower.includes('desistencia') || lower.includes('proprietario'))
    return 'Desistência do proprietário'
  if (lower.includes('garantia')) return 'Divergência em garantias'
  if (lower.includes('juridico') || lower.includes('certidao'))
    return 'Impedimento jurídico / certidões'
  if (lower.includes('comercial') || lower.includes('condicoes'))
    return 'Condições comerciais não aceitas'
  return 'Outros'
}

/**
 * Lê o arquivo Excel/CSV e retorna os cabeçalhos originais e linhas brutas para mapeamento.
 */
export async function readExcelHeadersAndRows(fileOrBuffer: File | ArrayBuffer): Promise<{
  headers: string[]
  rawRows: Record<string, unknown>[]
  sheetName: string
  suggestedMapping: Record<string, keyof ParsedTerrenoRow | 'ignorar'>
}> {
  let data: ArrayBuffer
  if (fileOrBuffer instanceof File) {
    data = await fileOrBuffer.arrayBuffer()
  } else {
    data = fileOrBuffer
  }

  const workbook = XLSX.read(data, { type: 'array', cellDates: true })
  const firstSheetName = workbook.SheetNames[0]
  if (!firstSheetName) {
    throw new Error('O arquivo Excel não contém nenhuma planilha válida.')
  }

  const worksheet = workbook.Sheets[firstSheetName]
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
    defval: '',
    raw: false,
  })

  // Obtém cabeçalhos da primeira linha exatamente como estão
  let headers: string[] = []
  if (rawRows.length > 0) {
    headers = Object.keys(rawRows[0])
  } else {
    // Tenta obter cabeçalhos diretamente do range da planilha
    const headerRows = XLSX.utils.sheet_to_json<string[]>(worksheet, { header: 1 })
    if (headerRows.length > 0 && Array.isArray(headerRows[0])) {
      headers = headerRows[0].map(String)
    }
  }

  // Gera mapeamento sugerido inicial
  const suggestedMapping: Record<string, keyof ParsedTerrenoRow | 'ignorar'> = {}
  for (let i = 0; i < headers.length; i++) {
    const h = headers[i]
    const suggested = autoSuggestField(h, i)
    suggestedMapping[h] = suggested || 'ignorar'
  }

  // Prioridade estrita para Coluna BJ (61 no índice 0): se existir a 62ª coluna, deve ser mapeada para preco
  const BJ_INDEX = 61
  if (headers.length > BJ_INDEX) {
    const bjHeader = headers[BJ_INDEX]
    suggestedMapping[bjHeader] = 'preco'
  }

  return {
    headers,
    rawRows,
    sheetName: firstSheetName,
    suggestedMapping,
  }
}

/**
 * Processa as linhas brutas utilizando o mapeamento definido pelo usuário
 * e aplica todas as regras de fallback e sanitização de schema.
 */
export function applyMappingAndParseRows(
  rawRows: Record<string, unknown>[],
  columnMapping: Record<string, keyof ParsedTerrenoRow | 'ignorar'>,
): ParsedTerrenoRow[] {
  const parsedRows: ParsedTerrenoRow[] = []

  // Inverte o mapeamento para facilitar busca de colunas por campo do app
  const fieldToHeaders: Record<string, string[]> = {}
  for (const [header, fieldKey] of Object.entries(columnMapping)) {
    if (fieldKey !== 'ignorar') {
      if (!fieldToHeaders[fieldKey]) fieldToHeaders[fieldKey] = []
      fieldToHeaders[fieldKey].push(header)
    }
  }

  for (let index = 0; index < rawRows.length; index++) {
    const raw = rawRows[index]

    const getRawValue = (
      fieldKey: keyof ParsedTerrenoRow,
      fallbackAliases: string[] = [],
    ): unknown => {
      // 1. Tenta pegar pelas colunas mapeadas explicitamente para esse campo
      const mappedHeaders = fieldToHeaders[fieldKey as string]
      if (mappedHeaders && mappedHeaders.length > 0) {
        for (const h of mappedHeaders) {
          const val = raw[h]
          if (val !== undefined && val !== null && String(val).trim() !== '') {
            return val
          }
        }
      }

      // 1.1 Para o campo 'preco', verifica se há coluna BJ por índice (61) na linha bruta
      if (fieldKey === 'preco') {
        const rawKeys = Object.keys(raw)
        if (rawKeys.length > 61) {
          const bjKey = rawKeys[61]
          const bjVal = raw[bjKey]
          if (bjVal !== undefined && bjVal !== null && String(bjVal).trim() !== '') {
            return bjVal
          }
        }
      }

      // 2. Tenta pegar por aliases na linha bruta
      for (const alias of fallbackAliases) {
        const normAlias = normalizeKey(alias)
        for (const [k, v] of Object.entries(raw)) {
          if (
            normalizeKey(k) === normAlias &&
            v !== undefined &&
            v !== null &&
            String(v).trim() !== ''
          ) {
            return v
          }
        }
      }

      return undefined
    }

    // Campos obrigatórios com fallback robusto
    const rawTitulo = getRawValue('titulo', [
      'titulo',
      'title',
      'nome_do_terreno',
      'terreno',
      'card_title',
      'nome',
    ])
    const rawCorretor = getRawValue('corretor_nome', [
      'corretor_nome',
      'corretor',
      'nome_do_corretor',
      'responsavel',
      'contato_nome',
      'assignee',
    ])
    const rawEndereco = getRawValue('endereco', [
      'endereco',
      'endereco_completo',
      'logradouro',
      'rua',
      'localizacao',
      'bairro_endereco',
    ])
    const rawCidade = getRawValue('cidade', [
      'cidade',
      'municipio',
      'cidade_do_terreno',
      'localidade',
    ])
    const rawEstado = getRawValue('estado', ['estado', 'uf', 'uf_estado', 'sigla_uf'])
    const rawFase = getRawValue('fase', [
      'current_phase',
      'fase_atual',
      'fase',
      'phase',
      'etapa',
      'status',
    ])

    // Se toda a linha for vazia, pula
    const hasAnyContent = Object.values(raw).some(
      (v) => v !== undefined && v !== null && String(v).trim() !== '',
    )
    if (!hasAnyContent) continue

    // 1. TITULO (Obrigatório: fallback para Endereço, Cidade ou Padrão)
    let titulo = rawTitulo ? String(rawTitulo).trim() : ''
    if (!titulo) {
      if (rawEndereco) {
        titulo = `Terreno em ${String(rawEndereco).trim()}`
      } else if (rawCidade) {
        titulo = `Terreno em ${String(rawCidade).trim()}`
      } else {
        titulo = `Oportunidade de Terreno #${index + 1}`
      }
    }

    // 2. CORRETOR_NOME (Obrigatório: fallback para Empresa ou "Não informado")
    let corretor_nome = rawCorretor ? String(rawCorretor).trim() : ''
    if (!corretor_nome) {
      const empresa = getRawValue('corretor_empresa', ['empresa', 'imobiliaria'])
      corretor_nome = empresa ? String(empresa).trim() : 'Não informado'
    }

    // 3. CIDADE & ESTADO
    let cidade = rawCidade ? String(rawCidade).trim() : ''
    let estado = rawEstado ? String(rawEstado).trim().toUpperCase() : ''
    if (estado.length > 2) {
      if (estado.includes('PARANA') || estado.includes('PARANÁ')) estado = 'PR'
      else if (estado.includes('SANTA CATARINA')) estado = 'SC'
      else if (estado.includes('SAO PAULO') || estado.includes('SÃO PAULO')) estado = 'SP'
      else estado = estado.slice(0, 2)
    }

    // 4. ENDERECO (Obrigatório: fallback para Cidade/Estado ou "Endereço a confirmar")
    let endereco = rawEndereco ? String(rawEndereco).trim() : ''
    if (!endereco) {
      if (cidade) {
        endereco = `${cidade}${estado ? ` - ${estado}` : ''}`
      } else {
        endereco = 'Endereço a confirmar'
      }
    }

    // 5. FASE (Normalizada conforme schema - TODAS com prefixo "Descarte" caem em 'Descarte')
    const fase = mapFase(rawFase)

    // Se a fase original da planilha continha informação de etapa (ex: "Descarte Pré-Qualificação", "Descarte Qualificação")
    const rawFaseStr = String(rawFase || '').trim()
    let faseOrigemExtraida: string | undefined = undefined
    if (rawFaseStr.toLowerCase().startsWith('descarte')) {
      const lowerRawFase = rawFaseStr.toLowerCase()
      if (
        lowerRawFase.includes('pré-qualificação') ||
        lowerRawFase.includes('pre-qualificacao') ||
        lowerRawFase.includes('pre qualificacao')
      ) {
        faseOrigemExtraida = 'Pré-Qualificação'
      } else if (lowerRawFase.includes('qualificação') || lowerRawFase.includes('qualificacao')) {
        faseOrigemExtraida = 'Qualificação'
      } else if (
        lowerRawFase.includes('estudo') ||
        lowerRawFase.includes('implantação') ||
        lowerRawFase.includes('implantacao')
      ) {
        faseOrigemExtraida = 'Estudo de Implantação'
      } else if (lowerRawFase.includes('massa')) {
        faseOrigemExtraida = 'Estudo de Implantação' // coluna Estudo de Massa removida
      } else if (lowerRawFase.includes('proposta')) {
        faseOrigemExtraida = 'Proposta'
      } else if (lowerRawFase.includes('contrato')) {
        faseOrigemExtraida = 'Contrato'
      }
    }

    // 6. AREA_PARANA
    const rawAreaParana = getRawValue('area_parana', ['area_parana', 'parana', 'no_parana'])
    const area_parana =
      estado === 'PR' || (rawAreaParana !== undefined && mapSimNao(rawAreaParana) === 'Sim')

    // 7. PRIORIDADE
    const rawPrio = String(
      getRawValue('prioridade', ['prioridade', 'priority']) || '',
    ).toLowerCase()
    let prioridade: 'Alta' | 'Média' | 'Baixa' = 'Média'
    if (rawPrio.includes('alta') || rawPrio.includes('high') || rawPrio.includes('urgente')) {
      prioridade = 'Alta'
    } else if (rawPrio.includes('baixa') || rawPrio.includes('low')) {
      prioridade = 'Baixa'
    }

    // 8. FORMATOS DE PAGAMENTO E GARANTIA (Múltipla Seleção -> Array de Strings)
    const rawFormatoPagamento = getRawValue('formato_pagamento', [
      'formato_pagamento',
      'formato_de_pagamento_da_proposta',
    ])
    const formato_pagamento = mapFormatoPagamentoArray(rawFormatoPagamento)

    const rawGarantiaCaixa = getRawValue('formato_garantia_caixa', [
      'formato_garantia_caixa',
      'garantia_caixa',
      'formato_de_garantia',
    ])
    const formato_garantia_caixa = mapFormatoGarantiaCaixaArray(rawGarantiaCaixa)

    // Condição de Negociação (multiselect -> array)
    const rawCondicaoNegociacao = getRawValue('condicao_negociacao', [
      'condicao_negociacao',
      'condicao_de_negociacao',
      'condicoes_de_pagamento',
      'condicao_comercial_sugerida',
    ])
    let condicao_negociacao: string[] = []
    if (rawCondicaoNegociacao) {
      const CONDICOES_VALIDAS_ARRAY = [
        'Aceita Permuta Financeira',
        'Aceita Permuta Física no Local',
        'Não aceita permuta',
        'Exigência de Entrada',
        'Outro',
      ]
      const rawParts = Array.isArray(rawCondicaoNegociacao)
        ? rawCondicaoNegociacao
        : String(rawCondicaoNegociacao).split(',')
      for (const part of rawParts) {
        const trimmed = String(part).trim()
        if (!trimmed) continue
        const match = CONDICOES_VALIDAS_ARRAY.find((c) => c.toLowerCase() === trimmed.toLowerCase())
        if (match && !condicao_negociacao.includes(match)) {
          condicao_negociacao.push(match)
        }
      }
    }

    // 9. DATAS E NÚMEROS (com parsing monetário e numérico robusto para BRL)
    const area_m2 = parseArea(
      getRawValue('area_m2', [
        'area_m2',
        'area_total_m2',
        'area_total',
        'area_m',
        'metragem',
        'area',
        'area_terreno_m2',
        'tamanho_m2',
        'area_total_m',
      ]),
      0,
    )
    const preco = parseNumber(
      getRawValue('preco', [
        'coluna_bj',
        'coluna bj',
        'bj',
        'valor_do_terreno',
        'valor_do_terreno_r',
        'valor_terreno',
        'valor_terreno_r',
        'preco',
        'valor_solicitado',
        'preco_venda',
        'valor_total',
        'valor',
        'price',
      ]),
      0,
    )
    const valor_medio_regiao = parseNumber(
      getRawValue('valor_medio_regiao', [
        'valor_medio_regiao',
        'valor_medio_apartamentos_da_regiao_im',
        'valor_medio_regiao_im',
        'ticket_regiao',
      ]),
    )
    const num_uh = parseNumber(
      getRawValue('num_uh', ['num_uh', 'n_de_uh', 'numero_de_uh', 'uhs', 'unidades']),
    )
    const valor_venda_medio_blendi = parseNumber(
      getRawValue('valor_venda_medio_blendi', [
        'valor_venda_medio_blendi',
        'valor_de_venda_medio_visao_blendi',
      ]),
    )
    const custo_obra_m2 = parseNumber(
      getRawValue('custo_obra_m2', ['custo_obra_m2', 'custo_de_obra_por_m2', 'custo_obra']),
    )
    const margem_liquida_percentual = parseNumber(
      getRawValue('margem_liquida_percentual', ['margem_liquida_percentual', 'margem_liquida']),
    )
    const valor_proposta = parseNumber(
      getRawValue('valor_proposta', ['valor_proposta', 'valor_da_proposta', 'proposta_valor']),
    )
    const valor_m2_terreno = parseNumber(
      getRawValue('valor_m2_terreno', ['valor_m2_terreno', 'valor_do_m2_do_terreno', 'valor_m2']),
    )
    const ticket_medio_proprietario = parseNumber(
      getRawValue('ticket_medio_proprietario', [
        'ticket_medio_proprietario',
        'ticket_medio_visao_proprietario',
      ]),
    )
    const ticket_medio_blendi = parseNumber(
      getRawValue('ticket_medio_blendi', ['ticket_medio_blendi', 'ticket_medio_visao_blendi']),
    )
    const vgv_empreendimento_blendi = parseNumber(
      getRawValue('vgv_empreendimento_blendi', [
        'vgv_empreendimento_blendi',
        'vgv_estimado_blendi',
        'vgv_total',
        'vgv',
      ]),
    )
    const percentual_vgv = parseNumber(
      getRawValue('percentual_vgv', ['percentual_vgv', 'percentual_do_vgv']),
    )
    const valor_proposta_contrato = parseNumber(
      getRawValue('valor_proposta_contrato', [
        'valor_proposta_contrato',
        'valor_da_proposta_no_contrato',
      ]),
    )
    const percentual_permuta = parseNumber(
      getRawValue('percentual_permuta', ['percentual_permuta', 'percentual_de_permuta']),
    )
    const valor_final_terreno = parseNumber(
      getRawValue('valor_final_terreno', ['valor_final_terreno', 'valor_final_negociado']),
    )
    const valor_final_m2 = parseNumber(
      getRawValue('valor_final_m2', ['valor_final_m2', 'valor_final_do_m2']),
    )
    const valor_final_proposta_negocio = parseNumber(
      getRawValue('valor_final_proposta_negocio', [
        'valor_final_proposta_negocio',
        'valor_fechamento',
      ]),
    )

    // Validação de datas
    const rawDataDescarte = parseExcelDate(
      getRawValue('data_descarte', [
        'data_descarte',
        'descartado_em',
        'discarded_at',
        'finished_at',
        'criado_em',
        'criado em',
        'created',
      ]),
    )
    const data_solicitacao_viabilidade_concessionarias = parseExcelDate(
      getRawValue('data_solicitacao_viabilidade_concessionarias', [
        'data_solicitacao_viabilidade_concessionarias',
      ]),
    )
    const data_envio_estudo = parseExcelDate(
      getRawValue('data_envio_estudo', ['data_envio_estudo']),
    )
    const data_entrega_estudo = parseExcelDate(
      getRawValue('data_entrega_estudo', ['data_entrega_estudo']),
    )
    const data_envio_proposta = parseExcelDate(
      getRawValue('data_envio_proposta', ['data_envio_proposta']),
    )
    const data_envio_proprietario = parseExcelDate(
      getRawValue('data_envio_proprietario', ['data_envio_proprietario']),
    )
    const data_assinatura_contrato = parseExcelDate(
      getRawValue('data_assinatura_contrato', ['data_assinatura_contrato']),
    )

    // Validação de URL e E-mail
    const link_trello = validateUrl(getRawValue('link_trello', ['link_trello', 'trello']))
    const corretor_email = validateEmail(
      getRawValue('corretor_email', ['corretor_email', 'email', 'e_mail']),
    )

    // Descarte e motivos
    const rawMotivoDescarte = String(
      getRawValue('motivo_descarte', [
        'motivo_descarte',
        'motivo_para_descarte',
        'motivo_do_descarte',
        'motivo_desqualificacao',
        'motivo_perda',
      ]) || '',
    ).trim()
    const rawFaseOrigem = String(
      getRawValue('fase_origem_descarte', [
        'fase_origem_descarte',
        'etapa_origem_descarte',
        'fase_de_origem',
      ]) || '',
    ).trim()

    const motivo_descarte_qualificacao =
      mapMotivoQualificacao(
        getRawValue('motivo_descarte_qualificacao', ['motivo_descarte_qualificacao']),
      ) ||
      (fase.includes('Qualificação') && rawMotivoDescarte
        ? mapMotivoQualificacao(rawMotivoDescarte)
        : undefined)
    const motivo_descarte_estudo =
      mapMotivoEstudo(getRawValue('motivo_descarte_estudo', ['motivo_descarte_estudo'])) ||
      (fase.includes('Estudo') && rawMotivoDescarte
        ? mapMotivoEstudo(rawMotivoDescarte)
        : undefined)
    const motivo_descarte_proposta =
      mapMotivoProposta(getRawValue('motivo_descarte_proposta', ['motivo_descarte_proposta'])) ||
      (fase.includes('Proposta') && rawMotivoDescarte
        ? mapMotivoProposta(rawMotivoDescarte)
        : undefined)
    const motivo_descarte_contrato =
      mapMotivoContrato(getRawValue('motivo_descarte_contrato', ['motivo_descarte_contrato'])) ||
      (fase.includes('Contrato') && rawMotivoDescarte
        ? mapMotivoContrato(rawMotivoDescarte)
        : undefined)

    const rawResultado = String(
      getRawValue('qualificacao_resultado', [
        'qualificacao_resultado',
        'resultado_pre_qualificacao',
      ]) || '',
    ).toLowerCase()
    let qualificacao_resultado: 'Pré-Qualificado' | 'Desqualificado' | undefined = undefined
    if (rawResultado.includes('desqualificado') || rawResultado.includes('reprovado')) {
      qualificacao_resultado = 'Desqualificado'
    } else if (rawResultado.includes('qualificado') || rawResultado.includes('aprovado')) {
      qualificacao_resultado = 'Pré-Qualificado'
    }

    // Data de descarte: se for fase de descarte e não houver data_descarte na planilha, usar data de criação ou hoje
    const rawCriadoEm = parseExcelDate(
      getRawValue('data_descarte', ['criado_em', 'criado em', 'created', 'created_at']),
    )
    const dataDescarteEfetiva = rawDataDescarte || (fase === 'Descarte' ? rawCriadoEm : undefined)

    const isDiscarded =
      fase.startsWith('Descarte') ||
      fase === 'Descarte' ||
      qualificacao_resultado === 'Desqualificado' ||
      Boolean(rawDataDescarte)

    const finalMotivo =
      rawMotivoDescarte ||
      motivo_descarte_qualificacao ||
      motivo_descarte_estudo ||
      motivo_descarte_proposta ||
      motivo_descarte_contrato ||
      (isDiscarded ? 'Outros' : undefined)

    const finalFaseOrigem =
      rawFaseOrigem ||
      faseOrigemExtraida ||
      (fase.includes('Qualificação')
        ? 'Qualificação'
        : fase.includes('Estudo')
          ? 'Estudo de Implantação'
          : fase.includes('Proposta')
            ? 'Proposta'
            : fase.includes('Contrato')
              ? 'Contrato'
              : undefined)

    const item: ParsedTerrenoRow = {
      titulo,
      corretor_nome,
      endereco,
      fase,
      cidade: cidade || 'Não informada',
      estado: estado || 'PR',
      area_parana,
      prioridade,
      area_m2: area_m2 !== undefined ? area_m2 : 0,
      preco: preco !== undefined ? preco : 0,
      condicao_negociacao: condicao_negociacao.length > 0 ? condicao_negociacao : undefined,
      descricao:
        String(getRawValue('descricao', ['descricao', 'detalhes', 'resumo']) || '').trim() ||
        undefined,
      corretor_empresa:
        String(
          getRawValue('corretor_empresa', ['corretor_empresa', 'empresa', 'imobiliaria']) || '',
        ).trim() || undefined,
      corretor_email: corretor_email || undefined,
      telefone:
        String(getRawValue('telefone', ['telefone', 'celular', 'whatsapp']) || '').trim() ||
        undefined,
      origem_lead:
        String(getRawValue('origem_lead', ['origem_lead', 'origem']) || '').trim() || undefined,
      primeira_vez: mapSimNao(getRawValue('primeira_vez', ['primeira_vez'])),
      cidade_estrategica: mapSimNao(
        getRawValue('cidade_estrategica', ['cidade_estrategica', 'planejamento_estrategico']),
      ),
      zoneamento:
        String(getRawValue('zoneamento', ['zoneamento', 'zona']) || '').trim() || undefined,
      max_pavimentos:
        String(getRawValue('max_pavimentos', ['max_pavimentos', 'pavimentos']) || '').trim() ||
        undefined,
      condicao_comercial:
        String(getRawValue('condicao_comercial', ['condicao_comercial']) || '').trim() || undefined,
      area_liquida_minima: mapSimNao(getRawValue('area_liquida_minima', ['area_liquida_minima'])),
      area_liquida_obs:
        String(
          getRawValue('area_liquida_obs', ['area_liquida_obs', 'area_liquida']) || '',
        ).trim() || undefined,
      topografia:
        String(getRawValue('topografia', ['topografia', 'relevo']) || '').trim() || undefined,
      entorno: String(getRawValue('entorno', ['entorno', 'vizinhanca']) || '').trim() || undefined,
      infra_nao_incidente:
        String(getRawValue('infra_nao_incidente', ['infra_nao_incidente']) || '').trim() ||
        undefined,
      valor_medio_regiao,
      documentacao_completa: mapSimNao(
        getRawValue('documentacao_completa', ['documentacao_completa']),
      ),
      qualificacao_resultado: isDiscarded ? 'Desqualificado' : qualificacao_resultado,
      observacao:
        String(getRawValue('observacao', ['observacao', 'notas']) || '').trim() || undefined,
      descartado_em: dataDescarteEfetiva,
      data_descarte: dataDescarteEfetiva,
      fase_origem_descarte: finalFaseOrigem,
      motivo_descarte: isDiscarded ? finalMotivo : undefined,

      viabilidade_previa:
        String(getRawValue('viabilidade_previa', ['viabilidade_previa']) || '').trim() || undefined,
      num_uh,
      valor_venda_medio_blendi,
      custo_obra_m2,
      margem_liquida_percentual,
      data_solicitacao_viabilidade_concessionarias,
      pasta_servidor_onedrive:
        String(
          getRawValue('pasta_servidor_onedrive', ['pasta_servidor_onedrive', 'link_onedrive']) ||
            '',
        ).trim() || undefined,
      terreno_qualificado: mapSimNao(getRawValue('terreno_qualificado', ['terreno_qualificado'])),
      motivo_descarte_qualificacao,

      data_envio_estudo,
      data_entrega_estudo,
      tipologia: String(getRawValue('tipologia', ['tipologia']) || '').trim() || undefined,
      link_trello,
      estudo_aprovado: mapSimNao(getRawValue('estudo_aprovado', ['estudo_aprovado'])),
      motivo_descarte_estudo,

      data_envio_proposta,
      valor_proposta,
      valor_m2_terreno,
      formato_pagamento: formato_pagamento.length > 0 ? formato_pagamento : undefined,
      ticket_medio_proprietario,
      ticket_medio_blendi,
      vgv_empreendimento_blendi,
      proposta_aceita: mapSimNao(getRawValue('proposta_aceita', ['proposta_aceita'])),
      motivo_descarte_proposta,

      data_envio_proprietario,
      data_assinatura_contrato,
      formato_garantia_caixa:
        formato_garantia_caixa.length > 0 ? formato_garantia_caixa : undefined,
      percentual_vgv,
      valor_proposta_contrato,
      contrato_assinado: mapSimNao(getRawValue('contrato_assinado', ['contrato_assinado'])),
      motivo_descarte_contrato,

      resumo_negocio_fechado:
        String(getRawValue('resumo_negocio_fechado', ['resumo_negocio_fechado']) || '').trim() ||
        undefined,
      percentual_permuta,
      formato_garantia:
        String(getRawValue('formato_garantia', ['formato_garantia']) || '').trim() || undefined,
      valor_final_terreno,
      valor_final_m2,
      valor_final_proposta_negocio,
    }

    parsedRows.push(item)
  }

  return parsedRows
}
