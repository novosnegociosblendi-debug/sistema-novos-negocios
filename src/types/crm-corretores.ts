export type StatusAgenda = 'agendada' | 'realizada' | 'cancelada'
export type OrigemAgenda = 'manual' | 'outlook'
export type DonoAgenda = 'Lucas' | 'Franco'
export type FiltroDonoAgenda = 'Todas' | 'Lucas' | 'Franco'

export interface CrmAgendaItem {
  id: string
  titulo: string
  parceiro_nome: string
  parceiro_empresa?: string
  parceiro_email?: string
  parceiro_telefone?: string
  parceiro_chave?: string
  data_inicio: string
  data_fim?: string
  status: StatusAgenda
  assunto?: string
  local_ou_link?: string
  observacoes?: string
  origem?: OrigemAgenda
  outlook_event_id?: string
  dono_agenda?: DonoAgenda
  created: string
  updated: string
}

export interface NovaAgendaInput {
  titulo: string
  parceiro_nome: string
  parceiro_empresa?: string
  parceiro_email?: string
  parceiro_telefone?: string
  data_inicio: string
  data_fim?: string
  status: StatusAgenda
  assunto?: string
  local_ou_link?: string
  observacoes?: string
  dono_agenda: DonoAgenda
}

export interface FunilParceiro {
  enviados: number
  qualificados: number
  noPipeline: number
  taxaQualificacao: number
  taxaConversaoPipeline: number
}

export interface CorretorRankingItem {
  id: string
  posicao: number
  nomeCompleto: string
  empresa: string
  telefone: string
  email?: string
  totalTerrenosEnviados: number
  totalQualificados: number
  totalNoPipeline: number
  totalAgendas: number
  agendasRealizadas: number
  cidades: string[]
  origens: string[]
  funil: FunilParceiro
  chave: string
}

export interface OutlookIntegrationStatus {
  configured: boolean
  connected: boolean
  accountEmail: string
  accountName: string
  ultimaSincronizacao: string | null
  totalAgendasOutlook: number
  dono?: DonoAgenda
  donos?: {
    Lucas: {
      dono: DonoAgenda
      connected: boolean
      accountEmail: string
      accountName: string
      ultimaSincronizacao: string | null
      totalAgendasOutlook: number
    }
    Franco: {
      dono: DonoAgenda
      connected: boolean
      accountEmail: string
      accountName: string
      ultimaSincronizacao: string | null
      totalAgendasOutlook: number
    }
  }
  prodCallbackUrl: string
  previewCallbackUrl: string
  internalCallbackUrl: string
}

export interface MetricasDonoItem {
  dono: DonoAgenda
  totalAgendas: number
  agendasRealizadas: number
  agendasAgendadas: number
  agendasCanceladas: number
  taxaRealizacao: number
}

export interface CrmMetricasGestor {
  totalAgendas: number
  agendasRealizadas: number
  agendasAgendadas: number
  agendasCanceladas: number
  totalParceirosAtivos: number
  totalTerrenosEnviados: number
  totalTerrenosQualificados: number
  totalTerrenosPipeline: number
  taxaRealizacaoAgendas: number
  taxaConversaoAgendasEmQualificados: number
  taxaConversaoAgendasEmPipeline: number
  comparativoDonos: {
    Lucas: MetricasDonoItem
    Franco: MetricasDonoItem
  }
}
