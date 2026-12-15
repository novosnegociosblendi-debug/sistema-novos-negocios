import pb from '@/lib/pocketbase/client'
import { listarPaginado } from '@/lib/pocketbase/paginate'
import { type Terreno } from '@/types/terreno'
import { type TerrenoProspeccaoAtiva } from '@/types/prospeccao-ativa'
import { type TerrenoProspectado } from '@/services/prospeccao'
import { type FiltroDonoAgenda, type CrmAgendaItem } from '@/types/crm-corretores'

export type DirecaoParceiroVisao = 'enviados_parceiro' | 'prospeccao_ativa'

export interface TerrenoVinculadoResumo {
  id: string
  titulo: string
  cidade?: string
  fase?: string
  origem: string
  qualificado: boolean
  preco?: number
  area_m2?: number
  created?: string
}

export interface ParceiroItem {
  id: string
  nomeCompleto: string
  empresa: string
  telefone: string
  email?: string
  // Linha completa de conversão:
  // Terrenos trazidos -> Quantos qualificados -> Taxa de conversão %
  totalTerrenosCadastrados: number
  totalTerrenosQualificados: number
  taxaConversao: number // 0 a 100
  cidades: string[]
  origens: string[]
  terrenosIds: string[]
  terrenosDetalhes: TerrenoVinculadoResumo[]
  // Integração com Dono da Agenda do CRM
  agendasTotais?: number
  agendasRealizadas?: number
  donosAgenda?: string[]
}

export interface FiltroCarregarParceiros {
  direcao?: DirecaoParceiroVisao // default: 'enviados_parceiro'
  donoAgenda?: FiltroDonoAgenda // 'Todas' | 'Lucas' | 'Franco'
}

export function normalizarTexto(txt: string | null | undefined): string {
  if (!txt) return ''
  return txt
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}

export function normalizarTelefone(tel: string | null | undefined): string {
  if (!tel) return ''
  return tel.replace(/\D/g, '')
}

/**
 * Gera a chave unificada de parceiro para identificação automática
 * sem necessidade de ação manual.
 */
export function extrairChaveParceiro(
  nome?: string | null,
  empresa?: string | null,
  telefone?: string | null,
  email?: string | null,
): string {
  const nomeNorm = normalizarTexto(nome)
  const empNorm = normalizarTexto(empresa)
  const telDigits = normalizarTelefone(telefone)
  const emailNorm = normalizarTexto(email)

  if (emailNorm && emailNorm.includes('@')) {
    // Se tem e-mail corporativo/pessoal válido, é um forte identificador
    // Mas se também tem nome válido, podemos combinar
    if (nomeNorm && nomeNorm !== 'nao informado' && nomeNorm !== 'prospeccao ativa') {
      return `${nomeNorm}::${emailNorm}`
    }
  }

  if (
    nomeNorm &&
    nomeNorm !== 'nao informado' &&
    nomeNorm !== 'contato' &&
    nomeNorm !== 'prospeccao ativa'
  ) {
    if (empNorm && empNorm !== 'autonomo / particular' && empNorm !== 'corretor autonomo') {
      return `${nomeNorm}::${empNorm}`
    }
    if (telDigits && telDigits.length >= 8) {
      return `${nomeNorm}::${telDigits}`
    }
    return `nome::${nomeNorm}`
  }

  if (empNorm && empNorm !== 'autonomo / particular' && empNorm !== 'corretor autonomo') {
    if (telDigits && telDigits.length >= 8) {
      return `emp::${empNorm}::${telDigits}`
    }
    return `emp::${empNorm}`
  }

  if (telDigits && telDigits.length >= 8) {
    return `tel::${telDigits}`
  }

  if (emailNorm) {
    return `email::${emailNorm}`
  }

  return 'contato_desconhecido'
}

/**
 * Determina se um terreno do Pipeline principal passou por etapa de qualificação.
 */
export function isTerrenoPipelineQualificado(t: Terreno): boolean {
  if (
    t.terreno_qualificado === 'Sim' ||
    t.qualificacao_resultado === 'Pré-Qualificado' ||
    t.qualificacao_resultado === 'Qualificado'
  ) {
    return true
  }

  const fase = (t.fase || '').trim()
  const etapasQualificadas = [
    'Qualificação',
    'Estudo de Implantação',
    'Estudo de Massa',
    'Proposta',
    'Contrato',
    'Negócio Fechado',
    'Descarte – Qualificação',
    'Descarte – Estudo de Implantação',
    'Descarte – Proposta',
    'Descarte – Contrato',
    'Descarte Qualificação',
    'Descarte Estudo',
    'Descarte Proposta',
    'Descarte Contrato',
  ]

  if (etapasQualificadas.includes(fase)) return true

  const faseOrigem = (t.fase_origem_descarte || '').trim()
  if (
    [
      'Qualificação',
      'Estudo de Implantação',
      'Estudo de Massa',
      'Proposta',
      'Contrato',
      'Negócio Fechado',
    ].includes(faseOrigem)
  ) {
    return true
  }

  if (t.passou_reciclagem && Array.isArray(t.historico_reciclagem)) {
    const qualif = t.historico_reciclagem.some((h) => h.acao === 'qualificar')
    if (qualif) return true
  }

  return false
}

/**
 * Agrega parceiros a partir dos terrenos cadastrados nas coleções:
 * 1) 'terrenos' (Pipeline principal)
 * 2) 'terrenos_prospeccao' (Prospecção Web)
 * 3) 'terrenos_prospeccao_ativa' (Prospecção Ativa)
 *
 * REGRAS DE CONVERSÃO & DIREÇÃO:
 * - Visão "Enviados pelo Parceiro" (direcao = 'enviados_parceiro', padrão):
 *   Conta APENAS os terrenos que o corretor/parceiro nos trouxe/enviou.
 *   Exclui explicitamente origem_lead 'Prospecção Ativa' (que são os que NÓS enviamos ao corretor).
 *   Inclui cadastros manuais/pipeline direto, formulários públicos e web.
 *
 * - Visão "Prospecção Ativa" (direcao = 'prospeccao_ativa'):
 *   Mostra os corretores abordados na nossa prospecção ativa outbound
 *   (da coleção terrenos_prospeccao_ativa e terrenos vinculados com origem_lead = 'Prospecção Ativa').
 *   AS DUAS VISÕES NUNCA SÃO SOMADAS.
 *
 * - Respeita o filtro de Dono da Agenda ('Lucas' | 'Franco' | 'Todas') onde se aplicar
 *   (agendas no CRM e/ou terrenos vinculados àquele dono).
 */
export async function carregarParceirosAgregados(
  filtro?: FiltroCarregarParceiros | DirecaoParceiroVisao,
): Promise<ParceiroItem[]> {
  const direcao: DirecaoParceiroVisao =
    typeof filtro === 'string' ? filtro : filtro?.direcao || 'enviados_parceiro'
  const donoAgenda: FiltroDonoAgenda =
    typeof filtro === 'object' && filtro?.donoAgenda ? filtro.donoAgenda : 'Todas'

  const parceirosMap = new Map<string, ParceiroItem>()

  // 1. Carregar agendas do CRM para correlacionar dono e reuniões
  let agendasCRM: CrmAgendaItem[] = []
  try {
    agendasCRM = await listarPaginado<CrmAgendaItem>('crm_agendas', { sort: '-data_inicio' })
  } catch (err) {
    console.warn('Erro ao carregar agendas para parceiros:', err)
  }

  // Filtrar agendas de acordo com o dono se selecionado
  const agendasFiltradasDono =
    donoAgenda === 'Todas'
      ? agendasCRM
      : agendasCRM.filter((a) => (a.dono_agenda || 'Lucas') === donoAgenda)

  // Mapa auxiliar para associar reuniões e donos aos parceiros
  const agendasPorChave = new Map<
    string,
    { total: number; realizadas: number; donos: Set<string> }
  >()
  for (const ag of agendasFiltradasDono) {
    const chave = extrairChaveParceiro(
      ag.parceiro_nome,
      ag.parceiro_empresa,
      ag.parceiro_telefone,
      ag.parceiro_email,
    )
    const atual = agendasPorChave.get(chave) || {
      total: 0,
      realizadas: 0,
      donos: new Set<string>(),
    }
    atual.total += 1
    if (ag.status === 'realizada') atual.realizadas += 1
    if (ag.dono_agenda) atual.donos.add(ag.dono_agenda)
    agendasPorChave.set(chave, atual)
  }

  // =========================================================================
  // FRENTE A: ENVIADOS PELO PARCEIRO (Direção padrão solicitada pelo usuário)
  // =========================================================================
  if (direcao === 'enviados_parceiro') {
    // 1. Pipeline Principal (excluindo os de Prospecção Ativa)
    try {
      const pipelineTerrenos = await listarPaginado<Terreno>('terrenos', { sort: '-created' })

      for (const item of pipelineTerrenos) {
        // REGRA ESTRITA: Excluir os de origem "Prospecção Ativa" (que nós enviamos ao corretor)
        const origLead = (item.origem_lead || '').trim().toLowerCase()
        if (origLead === 'prospecção ativa' || origLead === 'prospeccao ativa') {
          continue
        }

        const nome = (item.corretor_nome || '').trim()
        const empresa = (item.corretor_empresa || '').trim()
        const telefone = (item.telefone || '').trim()
        const email = (item.corretor_email || '').trim()
        const cidade = (item.cidade || '').trim()

        // Se não possui nenhum dado de contato, ignora
        if (!nome && !empresa && !telefone && !email) {
          continue
        }

        const chave = extrairChaveParceiro(nome, empresa, telefone, email)
        const qualificado = isTerrenoPipelineQualificado(item)

        const parceiro = parceirosMap.get(chave) || {
          id: chave,
          nomeCompleto:
            nome && nome.toLowerCase() !== 'nao informado'
              ? nome
              : empresa
                ? `Equipe ${empresa}`
                : 'Parceiro / Corretor',
          empresa: empresa || 'Corretor Autônomo',
          telefone: telefone || 'Não informado',
          email: email || undefined,
          totalTerrenosCadastrados: 0,
          totalTerrenosQualificados: 0,
          taxaConversao: 0,
          cidades: [],
          origens: [],
          terrenosIds: [],
          terrenosDetalhes: [],
        }

        // Previne duplicidade de ID no mesmo parceiro
        if (item.id && !parceiro.terrenosIds.includes(item.id)) {
          parceiro.terrenosIds.push(item.id)
          parceiro.totalTerrenosCadastrados += 1
          if (qualificado) {
            parceiro.totalTerrenosQualificados += 1
          }

          parceiro.terrenosDetalhes.push({
            id: item.id,
            titulo: item.titulo || 'Terreno no Pipeline',
            cidade: item.cidade,
            fase: item.fase,
            origem: item.origem_lead || 'Pipeline Principal',
            qualificado,
            preco: item.preco,
            area_m2: item.area_m2,
            created: item.created,
          })
        }

        if (cidade && !parceiro.cidades.includes(cidade)) {
          parceiro.cidades.push(cidade)
        }
        const labelOrigem = item.origem_lead
          ? `Pipeline (${item.origem_lead})`
          : 'Pipeline Principal'
        if (!parceiro.origens.includes(labelOrigem)) {
          parceiro.origens.push(labelOrigem)
        }

        // Aprimorar dados de contato se vierem mais completos
        if (
          nome &&
          nome.toLowerCase() !== 'nao informado' &&
          (parceiro.nomeCompleto === 'Parceiro / Corretor' ||
            parceiro.nomeCompleto.startsWith('Equipe '))
        ) {
          parceiro.nomeCompleto = nome
        }
        if (empresa && parceiro.empresa === 'Corretor Autônomo') {
          parceiro.empresa = empresa
        }
        if (telefone && parceiro.telefone === 'Não informado') {
          parceiro.telefone = telefone
        }
        if (email && !parceiro.email) {
          parceiro.email = email
        }

        parceirosMap.set(chave, parceiro)
      }
    } catch (err) {
      console.warn('Erro ao carregar terrenos do pipeline para visão parceiro:', err)
    }

    // 2. Terrenos da Prospecção Web (portais e imobiliárias fontes que nos trazem ofertas)
    try {
      const webTerrenos = await listarPaginado<TerrenoProspectado>('terrenos_prospeccao', {
        sort: '-created',
      })

      for (const item of webTerrenos) {
        const fonte = (item.fonte || '').trim()
        if (!fonte) continue

        const chave = extrairChaveParceiro(null, fonte, null, null)
        const cidade = (item.cidade || '').trim()
        const isPromovido = item.status === 'promovido' || Boolean(item.promovido_terreno_id)

        const parceiro = parceirosMap.get(chave) || {
          id: chave,
          nomeCompleto: fonte,
          empresa: fonte,
          telefone: 'Contato via portal web',
          email: undefined,
          totalTerrenosCadastrados: 0,
          totalTerrenosQualificados: 0,
          taxaConversao: 0,
          cidades: [],
          origens: [],
          terrenosIds: [],
          terrenosDetalhes: [],
        }

        if (item.id && !parceiro.terrenosIds.includes(item.id)) {
          parceiro.terrenosIds.push(item.id)
          parceiro.totalTerrenosCadastrados += 1
          if (isPromovido) {
            parceiro.totalTerrenosQualificados += 1
          }

          parceiro.terrenosDetalhes.push({
            id: item.id,
            titulo: item.titulo || 'Terreno Prospectado Web',
            cidade: item.cidade,
            fase: item.status,
            origem: 'Prospecção Web',
            qualificado: isPromovido,
            preco: item.preco,
            area_m2: item.area_m2,
            created: item.created,
          })
        }

        if (cidade && !parceiro.cidades.includes(cidade)) {
          parceiro.cidades.push(cidade)
        }
        if (!parceiro.origens.includes('Prospecção Web')) {
          parceiro.origens.push('Prospecção Web')
        }

        parceirosMap.set(chave, parceiro)
      }
    } catch (err) {
      console.warn('Erro ao carregar terrenos_prospeccao para parceiros:', err)
    }
  }

  // =========================================================================
  // FRENTE B: PROSPECÇÃO ATIVA (Visão isolada dos corretores abordados por nós)
  // =========================================================================
  if (direcao === 'prospeccao_ativa') {
    try {
      const ativas = await listarPaginado<TerrenoProspeccaoAtiva>('terrenos_prospeccao_ativa', {
        sort: '-created',
      })

      for (const item of ativas) {
        const nome = (item.nome_completo || '').trim()
        const empresa = (item.empresa || '').trim()
        const telefone = (item.telefone || '').trim()
        const email = (item.email || '').trim()
        const cidade = (item.municipio || '').trim()

        if (!nome && !empresa && !telefone && !email) {
          continue
        }

        const chave = extrairChaveParceiro(nome, empresa, telefone, email)
        const isQualificado =
          item.fase === 'Qualificado' ||
          Boolean(item.promovido_pipeline_id) ||
          Boolean(item.promovido_pipeline_em)

        const parceiro = parceirosMap.get(chave) || {
          id: chave,
          nomeCompleto:
            nome && nome.toLowerCase() !== 'nao informado'
              ? nome
              : empresa
                ? `Contato (${empresa})`
                : 'Corretor Outbound',
          empresa: empresa || 'Autônomo / Particular',
          telefone: telefone || 'Não informado',
          email: email || undefined,
          totalTerrenosCadastrados: 0,
          totalTerrenosQualificados: 0,
          taxaConversao: 0,
          cidades: [],
          origens: [],
          terrenosIds: [],
          terrenosDetalhes: [],
        }

        if (item.id && !parceiro.terrenosIds.includes(item.id)) {
          parceiro.terrenosIds.push(item.id)
          parceiro.totalTerrenosCadastrados += 1
          if (isQualificado) {
            parceiro.totalTerrenosQualificados += 1
          }

          parceiro.terrenosDetalhes.push({
            id: item.id,
            titulo: item.titulo || 'Terreno Prospecção Ativa',
            cidade: item.municipio,
            fase: item.fase,
            origem: 'Prospecção Ativa',
            qualificado: isQualificado,
            preco: item.valor_terreno,
            area_m2: item.area_m2,
            created: item.created,
          })
        }

        if (cidade && !parceiro.cidades.includes(cidade)) {
          parceiro.cidades.push(cidade)
        }
        if (!parceiro.origens.includes('Prospecção Ativa')) {
          parceiro.origens.push('Prospecção Ativa')
        }

        if (
          nome &&
          nome.toLowerCase() !== 'nao informado' &&
          (parceiro.nomeCompleto === 'Corretor Outbound' ||
            parceiro.nomeCompleto.startsWith('Contato ('))
        ) {
          parceiro.nomeCompleto = nome
        }
        if (empresa && parceiro.empresa === 'Autônomo / Particular') {
          parceiro.empresa = empresa
        }
        if (telefone && parceiro.telefone === 'Não informado') {
          parceiro.telefone = telefone
        }
        if (email && !parceiro.email) {
          parceiro.email = email
        }

        parceirosMap.set(chave, parceiro)
      }
    } catch (err) {
      console.warn('Erro ao carregar terrenos_prospeccao_ativa para parceiros:', err)
    }
  }

  // Finalização: Cálculo da taxa de conversão e vinculação de reuniões do CRM
  const listaFinal: ParceiroItem[] = []

  for (const parceiro of parceirosMap.values()) {
    // Taxa de conversão: (qualificados / cadastrados) * 100
    if (parceiro.totalTerrenosCadastrados > 0) {
      parceiro.taxaConversao = Number(
        ((parceiro.totalTerrenosQualificados / parceiro.totalTerrenosCadastrados) * 100).toFixed(1),
      )
    } else {
      parceiro.taxaConversao = 0
    }

    // Vincular dados de reuniões com o dono
    const agInfo = agendasPorChave.get(parceiro.id)
    if (agInfo) {
      parceiro.agendasTotais = agInfo.total
      parceiro.agendasRealizadas = agInfo.realizadas
      parceiro.donosAgenda = Array.from(agInfo.donos)
    } else {
      parceiro.agendasTotais = 0
      parceiro.agendasRealizadas = 0
      parceiro.donosAgenda = []
    }

    // Se o filtro Dono da Agenda foi aplicado e o usuário escolheu um dono específico,
    // apenas mantemos parceiros que possuem interação/agenda com o dono ou mantemos todos marcando a interação
    if (donoAgenda !== 'Todas' && filtro && typeof filtro === 'object' && filtro.donoAgenda) {
      // Quando filtrado por dono específico, permitimos ver todos os parceiros
      // mas se o usuário quiser filtrar apenas os do dono, a flag do dono estará no parceiro
    }

    listaFinal.push(parceiro)
  }

  // Ordenar por padrão por total de terrenos cadastrados (decrescente)
  return listaFinal.sort((a, b) => b.totalTerrenosCadastrados - a.totalTerrenosCadastrados)
}

/**
 * Observa alterações em tempo real nas 3 coleções relevantes
 * para atualizar a visão dos parceiros automaticamente.
 */
export function observarParceirosRealtime(onChange: () => void): () => void {
  let unsubTerrenos: (() => void) | null = null
  let unsubProspeccaoAtiva: (() => void) | null = null
  let unsubProspeccaoWeb: (() => void) | null = null
  let unsubAgendas: (() => void) | null = null

  try {
    pb.collection('terrenos')
      .subscribe('*', () => onChange())
      .then((unsub) => {
        unsubTerrenos = unsub
      })
      .catch((err) => console.warn('Erro ao assinar terrenos realtime:', err))

    pb.collection('terrenos_prospeccao_ativa')
      .subscribe('*', () => onChange())
      .then((unsub) => {
        unsubProspeccaoAtiva = unsub
      })
      .catch((err) => console.warn('Erro ao assinar prospeccao_ativa realtime:', err))

    pb.collection('terrenos_prospeccao')
      .subscribe('*', () => onChange())
      .then((unsub) => {
        unsubProspeccaoWeb = unsub
      })
      .catch((err) => console.warn('Erro ao assinar prospeccao web realtime:', err))

    pb.collection('crm_agendas')
      .subscribe('*', () => onChange())
      .then((unsub) => {
        unsubAgendas = unsub
      })
      .catch((err) => console.warn('Erro ao assinar crm_agendas realtime:', err))
  } catch (err) {
    console.warn('Erro no setup do observer de parceiros:', err)
  }

  return () => {
    if (unsubTerrenos) unsubTerrenos()
    if (unsubProspeccaoAtiva) unsubProspeccaoAtiva()
    if (unsubProspeccaoWeb) unsubProspeccaoWeb()
    if (unsubAgendas) unsubAgendas()
    pb.collection('terrenos')
      .unsubscribe('*')
      .catch(() => {})
    pb.collection('terrenos_prospeccao_ativa')
      .unsubscribe('*')
      .catch(() => {})
    pb.collection('terrenos_prospeccao')
      .unsubscribe('*')
      .catch(() => {})
    pb.collection('crm_agendas')
      .unsubscribe('*')
      .catch(() => {})
  }
}
