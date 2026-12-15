import pb from '@/lib/pocketbase/client'
import { listarPaginado } from '@/lib/pocketbase/paginate'
import {
  type CrmAgendaItem,
  type NovaAgendaInput,
  type CorretorRankingItem,
  type OutlookIntegrationStatus,
  type CrmMetricasGestor,
  type DonoAgenda,
  type FiltroDonoAgenda,
} from '@/types/crm-corretores'
import { carregarParceirosAgregados } from '@/services/parceiros'

function normalizarChave(nome: string, empresa?: string): string {
  const n = (nome || '').toLowerCase().trim()
  const e = (empresa || '').toLowerCase().trim()
  return `${n}::${e}`
}

/**
 * Listar agendas do CRM (opcionalmente filtradas por dono)
 */
export async function listarAgendasCRM(filtroDono?: FiltroDonoAgenda): Promise<CrmAgendaItem[]> {
  try {
    let filter = ''
    if (filtroDono && filtroDono !== 'Todas') {
      filter = `dono_agenda = '${filtroDono}'`
    }
    const records = await listarPaginado<CrmAgendaItem>('crm_agendas', {
      filter: filter || undefined,
      sort: '-data_inicio',
    })
    return records
  } catch (err) {
    console.error('Erro ao listar agendas CRM:', err)
    return []
  }
}

/**
 * Criar nova agenda manual no CRM com dono especificado
 */
export async function criarAgendaCRM(input: NovaAgendaInput): Promise<CrmAgendaItem> {
  const chave = normalizarChave(input.parceiro_nome, input.parceiro_empresa)
  const payload = {
    ...input,
    dono_agenda: input.dono_agenda || 'Lucas',
    parceiro_chave: chave,
    origem: 'manual',
  }

  const rec = await pb.collection('crm_agendas').create<CrmAgendaItem>(payload)
  return rec
}

/**
 * Atualizar status de uma agenda
 */
export async function atualizarStatusAgendaCRM(
  id: string,
  status: 'agendada' | 'realizada' | 'cancelada',
): Promise<CrmAgendaItem> {
  const rec = await pb.collection('crm_agendas').update<CrmAgendaItem>(id, { status })
  return rec
}

/**
 * Excluir uma agenda
 */
export async function excluirAgendaCRM(id: string): Promise<boolean> {
  await pb.collection('crm_agendas').delete(id)
  return true
}

/**
 * Carregar status de conexão do Microsoft Outlook (por dono, default Lucas)
 */
export async function obterStatusOutlook(dono?: DonoAgenda): Promise<OutlookIntegrationStatus> {
  const backendUrl = pb.baseUrl.replace(/\/$/, '')
  const targetDono = dono || 'Lucas'
  const defaultStatus: OutlookIntegrationStatus = {
    configured: false,
    connected: false,
    accountEmail: '',
    accountName: '',
    ultimaSincronizacao: null,
    totalAgendasOutlook: 0,
    dono: targetDono,
    donos: {
      Lucas: {
        dono: 'Lucas',
        connected: false,
        accountEmail: '',
        accountName: '',
        ultimaSincronizacao: null,
        totalAgendasOutlook: 0,
      },
      Franco: {
        dono: 'Franco',
        connected: false,
        accountEmail: '',
        accountName: '',
        ultimaSincronizacao: null,
        totalAgendasOutlook: 0,
      },
    },
    prodCallbackUrl: `${backendUrl}/backend/v1/crm/outlook/callback`,
    previewCallbackUrl: `${backendUrl}/backend/v1/crm/outlook/callback`,
    internalCallbackUrl: `${backendUrl}/backend/v1/crm/outlook/callback`,
  }

  try {
    const res = await pb.send<OutlookIntegrationStatus>(
      `/backend/v1/crm/outlook/status?dono=${encodeURIComponent(targetDono)}`,
      {
        method: 'GET',
      },
    )
    return {
      ...defaultStatus,
      ...res,
      donos: {
        ...defaultStatus.donos,
        ...(res.donos || {}),
      },
    }
  } catch (err) {
    console.warn('Falha ao checar status do Outlook:', err)
    return defaultStatus
  }
}

/**
 * Obter URL de autorização da Microsoft para redirecionar o usuário vinculado ao dono
 */
export function obterUrlAutenticacaoOutlook(dono?: DonoAgenda): string {
  const backendUrl = pb.baseUrl.replace(/\/$/, '')
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const isPreview = origin.includes('preview')
  const callbackPath = '/backend/v1/crm/outlook/callback'
  const appHost = isPreview ? 'gestao-de-terrenos-b8d2a--preview' : 'gestao-de-terrenos-b8d2a'
  const redirectUri = `https://${appHost}.go` + `skip.app${callbackPath}`
  const targetDono = dono || 'Lucas'

  return `${backendUrl}/backend/v1/crm/outlook/auth?redirect_uri=${encodeURIComponent(redirectUri)}&dono=${encodeURIComponent(targetDono)}`
}

/**
 * Disparar sincronização manual de eventos com o Outlook para um dono específico
 */
export async function sincronizarOutlook(dono?: DonoAgenda): Promise<{
  success: boolean
  dono?: DonoAgenda
  agendas_criadas: number
  agendas_atualizadas: number
  eventos_recebidos: number
  ultima_sincronizacao: string
}> {
  const targetDono = dono || 'Lucas'
  const res = await pb.send<{
    success: boolean
    dono?: DonoAgenda
    agendas_criadas: number
    agendas_atualizadas: number
    eventos_recebidos: number
    ultima_sincronizacao: string
  }>('/backend/v1/crm/outlook/sync', {
    method: 'POST',
    body: { dono: targetDono },
  })
  return res
}

/**
 * Desconectar conta do Outlook de um dono específico
 */
export async function desconectarOutlook(dono?: DonoAgenda): Promise<boolean> {
  const targetDono = dono || 'Lucas'
  try {
    await pb.send('/backend/v1/crm/outlook/disconnect', {
      method: 'POST',
      body: { dono: targetDono },
    })
    return true
  } catch (err) {
    console.error('Erro ao desconectar Outlook:', err)
    return false
  }
}

/**
 * Carrega a visão consolidada de corretores / parceiros para o CRM:
 * - Terrenos enviados (todas as fontes)
 * - Terrenos qualificados
 * - Terrenos no Pipeline principal
 * - Agendas totais e realizadas (filtradas de acordo com o dono da agenda escolhido)
 * - Funil individual (enviados -> qualificados -> no pipeline)
 * - Ranking ordenado
 * - Métricas do gestor com comparativo Lucas vs Franco
 */
export async function carregarDadosCrmCorretores(filtroDono: FiltroDonoAgenda = 'Todas'): Promise<{
  ranking: CorretorRankingItem[]
  agendas: CrmAgendaItem[]
  metricasGestor: CrmMetricasGestor
}> {
  // 1. Carregar parceiros agregados
  const parceiros = await carregarParceirosAgregados()

  // 2. Carregar todas as agendas registradas para cálculo global e comparativo
  const todasAgendas = await listarAgendasCRM()

  // Agendas da visão atual (filtrada por dono)
  const agendasVisao =
    filtroDono === 'Todas'
      ? todasAgendas
      : todasAgendas.filter((a) => (a.dono_agenda || 'Lucas') === filtroDono)

  // Agrupar agendas por parceiro na VISÃO ATUAL
  const agendasPorParceiro = new Map<string, { total: number; realizadas: number }>()

  for (const ag of agendasVisao) {
    const nomeNorm = (ag.parceiro_nome || '').toLowerCase().trim()
    const emailNorm = (ag.parceiro_email || '').toLowerCase().trim()
    const empNorm = (ag.parceiro_empresa || '').toLowerCase().trim()

    // Encontrar parceiro correspondente
    const parceiroMatch = parceiros.find((p) => {
      const pNome = p.nomeCompleto.toLowerCase().trim()
      const pEmail = (p.email || '').toLowerCase().trim()
      const pEmp = p.empresa.toLowerCase().trim()

      if (emailNorm && pEmail && emailNorm === pEmail) return true
      if (
        nomeNorm &&
        pNome &&
        (pNome === nomeNorm || pNome.includes(nomeNorm) || nomeNorm.includes(pNome))
      )
        return true
      if (empNorm && pEmp && empNorm === pEmp && empNorm !== 'autônomo / particular') return true
      return false
    })

    const chave = parceiroMatch ? parceiroMatch.id : ag.parceiro_chave || `${nomeNorm}::${empNorm}`
    const atual = agendasPorParceiro.get(chave) || { total: 0, realizadas: 0 }
    atual.total += 1
    if (ag.status === 'realizada') {
      atual.realizadas += 1
    }
    agendasPorParceiro.set(chave, atual)

    if (parceiroMatch && parceiroMatch.id) {
      agendasPorParceiro.set(parceiroMatch.id, atual)
    }
  }

  // Montar ranking dos corretores
  const ranking: CorretorRankingItem[] = parceiros.map((p) => {
    const noPipeline = p.origens.includes('Pipeline Principal')
      ? p.totalTerrenosCadastrados
      : p.totalTerrenosQualificados

    const enviados = p.totalTerrenosCadastrados
    const qualificados = p.totalTerrenosQualificados

    const taxaQualificacao = enviados > 0 ? (qualificados / enviados) * 100 : 0
    const taxaConversaoPipeline = qualificados > 0 ? (noPipeline / qualificados) * 100 : 0

    const agData = agendasPorParceiro.get(p.id) || { total: 0, realizadas: 0 }

    return {
      id: p.id,
      posicao: 0,
      nomeCompleto: p.nomeCompleto,
      empresa: p.empresa,
      telefone: p.telefone,
      email: p.email,
      totalTerrenosEnviados: enviados,
      totalQualificados: qualificados,
      totalNoPipeline: noPipeline,
      totalAgendas: agData.total,
      agendasRealizadas: agData.realizadas,
      cidades: p.cidades,
      origens: p.origens,
      funil: {
        enviados,
        qualificados,
        noPipeline,
        taxaQualificacao,
        taxaConversaoPipeline,
      },
      chave: p.id,
    }
  })

  // Ordenar pelo total de terrenos no pipeline / qualificados
  ranking.sort((a, b) => {
    if (b.totalNoPipeline !== a.totalNoPipeline) {
      return b.totalNoPipeline - a.totalNoPipeline
    }
    if (b.totalTerrenosEnviados !== a.totalTerrenosEnviados) {
      return b.totalTerrenosEnviados - a.totalTerrenosEnviados
    }
    return b.totalQualificados - a.totalQualificados
  })

  ranking.forEach((item, idx) => {
    item.posicao = idx + 1
  })

  // 3. Métricas do gestor para a visão atual
  const totalAgendas = agendasVisao.length
  const agendasRealizadas = agendasVisao.filter((a) => a.status === 'realizada').length
  const agendasAgendadas = agendasVisao.filter((a) => a.status === 'agendada').length
  const agendasCanceladas = agendasVisao.filter((a) => a.status === 'cancelada').length

  const totalTerrenosEnviados = ranking.reduce((acc, r) => acc + r.totalTerrenosEnviados, 0)
  const totalTerrenosQualificados = ranking.reduce((acc, r) => acc + r.totalQualificados, 0)
  const totalTerrenosPipeline = ranking.reduce((acc, r) => acc + r.totalNoPipeline, 0)

  const taxaRealizacaoAgendas = totalAgendas > 0 ? (agendasRealizadas / totalAgendas) * 100 : 0

  const taxaConversaoAgendasEmQualificados =
    agendasRealizadas > 0 ? Math.min(100, (totalTerrenosQualificados / agendasRealizadas) * 100) : 0

  const taxaConversaoAgendasEmPipeline =
    agendasRealizadas > 0 ? Math.min(100, (totalTerrenosPipeline / agendasRealizadas) * 100) : 0

  // 4. Comparativo detalhado Lucas vs Franco (usando todas as agendas)
  const calcDono = (dono: DonoAgenda) => {
    const agDono = todasAgendas.filter((a) => (a.dono_agenda || 'Lucas') === dono)
    const total = agDono.length
    const real = agDono.filter((a) => a.status === 'realizada').length
    const agend = agDono.filter((a) => a.status === 'agendada').length
    const canc = agDono.filter((a) => a.status === 'cancelada').length
    const taxa = total > 0 ? (real / total) * 100 : 0
    return {
      dono,
      totalAgendas: total,
      agendasRealizadas: real,
      agendasAgendadas: agend,
      agendasCanceladas: canc,
      taxaRealizacao: taxa,
    }
  }

  const metricasGestor: CrmMetricasGestor = {
    totalAgendas,
    agendasRealizadas,
    agendasAgendadas,
    agendasCanceladas,
    totalParceirosAtivos: ranking.length,
    totalTerrenosEnviados,
    totalTerrenosQualificados,
    totalTerrenosPipeline,
    taxaRealizacaoAgendas,
    taxaConversaoAgendasEmQualificados,
    taxaConversaoAgendasEmPipeline,
    comparativoDonos: {
      Lucas: calcDono('Lucas'),
      Franco: calcDono('Franco'),
    },
  }

  return {
    ranking,
    agendas: agendasVisao,
    metricasGestor,
  }
}
