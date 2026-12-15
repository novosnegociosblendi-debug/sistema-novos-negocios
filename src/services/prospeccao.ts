import pb from '@/lib/pocketbase/client'
import { listarPaginado } from '@/lib/pocketbase/paginate'

export interface TerrenoProspectado {
  id: string
  titulo: string
  preco: number
  area_m2: number
  cidade: string
  estado: string
  link_anuncio: string
  link_suspeito?: boolean
  link_motivo_suspeito?: string
  fonte: string
  data_captura: string
  status: 'disponivel' | 'promovido' | 'descartado' | 'ignorado'
  bairro?: string
  observacoes?: string
  motivo_descarte?: string
  descartado_em?: string
  promovido_em?: string
  promovido_terreno_id?: string
  reciclado?: boolean
  reciclado_em?: string
  descartado_definitivo?: boolean
  descartado_definitivo_em?: string
  passou_reciclagem?: boolean
  ciclo_reciclagem?: number
  historico_reciclagem?: Array<{
    ido_em?: string
    voltou_em?: string
    acao?: 'reativar' | 'qualificar'
    origem?: string
    fase_destino?: string
    motivo?: string
  }>
  recuperado_em?: string
  recuperado_motivo?: string
  created: string
  updated: string
}

/**
 * Heurística resiliente para checar se uma URL de anúncio é genérica ou página de busca/listagem.
 * Deriva da própria string da URL caso o backend ainda não tenha gravado a flag ou para validações em tempo real.
 */
export function isLinkAnuncioSuspeito(terreno: Partial<TerrenoProspectado> | string): boolean {
  if (typeof terreno === 'object' && terreno !== null) {
    if (terreno.link_suspeito === true) return true
    if (terreno.link_suspeito === false) return false
  }

  const urlStr = typeof terreno === 'string' ? terreno : terreno?.link_anuncio
  if (!urlStr) return true
  const clean = String(urlStr).toLowerCase().trim()

  const termosBusca = [
    '/buscar/',
    '/buscar?',
    '/busca/',
    '/busca?',
    '/pesquisa/',
    '/pesquisa?',
    '/resultado/',
    '/resultados/',
    '/todos/',
    '/comprar/londrina-pr/terreno',
    '/imoveis/a-venda/terreno/londrina',
    '/tudo-imovel.php',
    'pagina=',
    'pagina-',
    '/pagina/',
    'ordem-',
    'ordem=',
    'area_minima',
    'area-total-',
  ]

  for (const t of termosBusca) {
    if (clean.includes(t)) return true
  }

  try {
    const parsed = new URL(urlStr)
    const pathname = parsed.pathname.replace(/\/+$/, '')
    if (!pathname || pathname === '' || pathname === '/') return true
    const segments = pathname.split('/').filter(Boolean)
    if (
      segments.length <= 1 &&
      ['imoveis', 'venda', 'comprar', 'alugar', 'buscar'].includes(segments[0])
    ) {
      return true
    }
  } catch {
    return true
  }

  return false
}
export interface ExecutarProspeccaoResult {
  success: boolean
  novos_capturados: number
  ja_existentes: number
  descartados_filtros: number
  total_portais_consultados?: number
  detalhes: Array<{
    site: string
    cidade?: string
    url?: string
    status: string
    itens_encontrados?: number
    message?: string
  }>
  timestamp: string
}

export interface PromoverTerrenoResult {
  success: boolean
  terreno_id: string
  titulo?: string
  mensagem: string
}

export async function listarTerrenosProspectados(): Promise<TerrenoProspectado[]> {
  // Paginação progressiva (máx. 300 por requisição): a listagem completa de uma
  // vez travava o backend nas telas de Prospecção Web e Relatórios.
  return listarPaginado<TerrenoProspectado>('terrenos_prospeccao', { sort: '-created' })
}

export async function descartarTerrenoProspectado(
  id: string,
  motivo?: string,
): Promise<TerrenoProspectado> {
  const hojeIso = new Date().toISOString()
  return pb.collection('terrenos_prospeccao').update<TerrenoProspectado>(id, {
    status: 'descartado',
    motivo_descarte: motivo || 'Descartado pelo usuário na Prospecção Web',
    descartado_em: hojeIso,
    reciclado: false,
    descartado_definitivo: false,
  })
}

export async function reciclarTerrenoProspectado(
  id: string,
  motivo?: string,
): Promise<TerrenoProspectado> {
  const hojeIso = new Date().toISOString()
  return pb.collection('terrenos_prospeccao').update<TerrenoProspectado>(id, {
    status: 'descartado',
    motivo_descarte: motivo || 'Enviado para Reciclagem',
    descartado_em: hojeIso,
    reciclado: true,
    reciclado_em: hojeIso,
    descartado_definitivo: false,
  })
}

export async function reativarTerrenoProspectado(
  id: string,
  dadosAtuais?: Partial<TerrenoProspectado>,
): Promise<TerrenoProspectado> {
  const agora = new Date().toISOString()
  const cicloAtual = Number(dadosAtuais?.ciclo_reciclagem || 0) + 1
  const historicoAnterior = Array.isArray(dadosAtuais?.historico_reciclagem)
    ? [...dadosAtuais.historico_reciclagem]
    : []

  historicoAnterior.push({
    ido_em: dadosAtuais?.reciclado_em || dadosAtuais?.descartado_em,
    voltou_em: agora,
    acao: 'reativar',
    origem: 'Prospecção Web',
    fase_destino: 'disponivel',
    motivo: dadosAtuais?.motivo_descarte || '',
  })

  return pb.collection('terrenos_prospeccao').update<TerrenoProspectado>(id, {
    status: 'disponivel',
    motivo_descarte: '',
    descartado_em: '',
    reciclado: false,
    reciclado_em: '',
    descartado_definitivo: false,
    descartado_definitivo_em: '',
    passou_reciclagem: true,
    ciclo_reciclagem: cicloAtual,
    historico_reciclagem: historicoAnterior,
    recuperado_em: agora,
    recuperado_motivo: 'Reativado da Reciclagem para Vitrine Disponível',
  })
}

export async function qualificarTerrenoProspectado(
  prospeccao: TerrenoProspectado,
): Promise<{ prospeccao: TerrenoProspectado; terrenoPipelineId?: string }> {
  const agora = new Date().toISOString()
  const cicloAtual = Number(prospeccao.ciclo_reciclagem || 0) + 1
  const historicoAnterior = Array.isArray(prospeccao.historico_reciclagem)
    ? [...prospeccao.historico_reciclagem]
    : []

  historicoAnterior.push({
    ido_em: prospeccao.reciclado_em || prospeccao.descartado_em,
    voltou_em: agora,
    acao: 'qualificar',
    origem: 'Prospecção Web',
    fase_destino: 'Qualificação',
    motivo: prospeccao.motivo_descarte || '',
  })

  let pipelineId = prospeccao.promovido_terreno_id

  // 1. Se já possui terreno vinculado no Pipeline, atualiza-o SEM CRIAR DUPLICADO
  if (pipelineId) {
    try {
      await pb.collection('terrenos').update(pipelineId, {
        fase: 'Qualificação',
        qualificacao_resultado: 'Pré-Qualificado',
        terreno_qualificado: 'Sim',
        reciclado: false,
        reciclado_em: '',
        descartado_definitivo: false,
        descartado_definitivo_em: '',
        passou_reciclagem: true,
        ciclo_reciclagem: cicloAtual,
        historico_reciclagem: historicoAnterior,
        recuperado_em: agora,
        recuperado_motivo: 'Qualificado diretamente da Reciclagem (Origem: Prospecção Web)',
      })
    } catch (e) {
      console.warn('Erro ao atualizar terreno vinculado no Pipeline:', e)
      pipelineId = undefined
    }
  }

  // 2. Se não tinha terreno vinculado, cria no Pipeline já na fase 'Qualificação'
  if (!pipelineId) {
    try {
      const preco = prospeccao.preco || 0
      const area = prospeccao.area_m2 || 0
      const cidade = prospeccao.cidade || 'Londrina'
      const estado = prospeccao.estado || 'PR'
      const fonte = prospeccao.fonte || 'Prospecção Web'
      const link = prospeccao.link_anuncio || ''
      const valorM2 = area > 0 && preco > 0 ? Number((preco / area).toFixed(2)) : 0

      const novo = await pb.collection('terrenos').create({
        titulo: prospeccao.titulo,
        nome: prospeccao.titulo,
        fase: 'Qualificação',
        qualificacao_resultado: 'Pré-Qualificado',
        terreno_qualificado: 'Sim',
        prioridade: 'Alta',
        cidade,
        estado,
        uf: estado,
        area_m2: area > 0 ? area : null,
        preco: preco > 0 ? preco : null,
        valor_m2_terreno: valorM2 > 0 ? valorM2 : null,
        link_pipefy: link,
        origem_lead: 'Prospecção Web',
        corretor_empresa: fonte,
        tags: ['Prospecção Web', fonte, 'Reciclagem'],
        data_recebimento: agora.slice(0, 10),
        descricao: `Qualificado a partir da Reciclagem (${fonte}). Link original: ${link}`,
        observacao: `Origem: Prospecção Web (${fonte}) | Qualificado diretamente da Reciclagem`,
        passou_reciclagem: true,
        ciclo_reciclagem: cicloAtual,
        historico_reciclagem: historicoAnterior,
        recuperado_em: agora,
        recuperado_motivo: 'Qualificado da Reciclagem',
      })
      pipelineId = novo.id
    } catch (e) {
      console.warn('Erro ao criar terreno no Pipeline via Prospecção Web:', e)
    }
  }

  // Atualiza o registro em terrenos_prospeccao com o lastro e status 'promovido'
  const atualizado = await pb
    .collection('terrenos_prospeccao')
    .update<TerrenoProspectado>(prospeccao.id, {
      status: 'promovido',
      promovido_terreno_id: pipelineId || prospeccao.promovido_terreno_id || '',
      promovido_em: agora.slice(0, 10),
      reciclado: false,
      reciclado_em: '',
      descartado_definitivo: false,
      descartado_definitivo_em: '',
      passou_reciclagem: true,
      ciclo_reciclagem: cicloAtual,
      historico_reciclagem: historicoAnterior,
      recuperado_em: agora,
      recuperado_motivo: 'Qualificado diretamente da Reciclagem',
    })

  return { prospeccao: atualizado, terrenoPipelineId: pipelineId }
}

export async function descartarDefinitivoTerrenoProspectado(
  id: string,
): Promise<TerrenoProspectado> {
  const hojeIso = new Date().toISOString()
  return pb.collection('terrenos_prospeccao').update<TerrenoProspectado>(id, {
    reciclado: false,
    descartado_definitivo: true,
    descartado_definitivo_em: hojeIso,
  })
}

/**
 * Atualiza manualmente o link do anúncio de um terreno da Prospecção Web.
 * Avalia se o novo link ainda é suspeito ou limpo, removendo o selo de suspeito se for uma URL específica válida.
 */
export async function atualizarLinkAnuncioProspectado(
  id: string,
  novoLink: string,
): Promise<TerrenoProspectado> {
  const trimmed = novoLink.trim()
  const suspeito = isLinkAnuncioSuspeito(trimmed)
  const payload: Record<string, any> = {
    link_anuncio: trimmed,
    link_suspeito: suspeito,
    link_motivo_suspeito: suspeito ? 'URL com formato de busca ou listagem geral' : '',
  }

  const record = await pb.collection('terrenos_prospeccao').update<TerrenoProspectado>(id, payload)
  return record
}

export async function executarProspeccaoWeb(): Promise<ExecutarProspeccaoResult> {
  return pb.send<ExecutarProspeccaoResult>('/backend/v1/prospeccao/executar', {
    method: 'POST',
  })
}

export async function promoverTerrenoParaPipeline(
  prospeccaoId: string,
): Promise<PromoverTerrenoResult> {
  // 1. Tenta acionar a rota especializada do backend
  try {
    const res = await pb.send<PromoverTerrenoResult>('/backend/v1/prospeccao/promover', {
      method: 'POST',
      body: JSON.stringify({ prospeccao_id: prospeccaoId }),
    })
    if (res && res.success) {
      return res
    }
  } catch (err: unknown) {
    const status = (err as { status?: number })?.status
    const responseData = (err as { response?: { error?: string; message?: string } })?.response
    const errMsg =
      responseData?.error || responseData?.message || (err as { message?: string })?.message || ''

    console.warn(
      `[promoverTerrenoParaPipeline] Rota do backend retornou status ${status || 'desconhecido'}: ${errMsg}. Acionando fallback direto via PocketBase SDK...`,
    )
  }

  // 2. Fallback resiliente direto pelas collections do PocketBase:
  // Cobre qualquer falha na rota (404, 500, 502, 503, erro de rede ou validação)
  try {
    const recProspeccao = await pb
      .collection('terrenos_prospeccao')
      .getOne<TerrenoProspectado>(prospeccaoId)

    const hojeData = new Date().toISOString().slice(0, 10)
    const titulo = (recProspeccao.titulo || 'Terreno Prospectado').trim()
    const preco = Number(recProspeccao.preco) || 0
    const area = Number(recProspeccao.area_m2) || 0
    const cidade = (recProspeccao.cidade || 'Londrina').trim()
    const estado = (recProspeccao.estado || 'PR').trim()
    const linkAnuncio = (recProspeccao.link_anuncio || '').trim()
    const fonte = (recProspeccao.fonte || 'Prospecção Web').trim()
    const corretorNome = fonte || 'Prospecção Web'
    const valorM2 = area > 0 && preco > 0 ? Number((preco / area).toFixed(2)) : 0

    let enderecoFormatado = cidade + (estado ? ` - ${estado}` : '')
    if (linkAnuncio) {
      enderecoFormatado += ` (Anúncio: ${linkAnuncio})`
    }

    // Idempotência A: Se já possui promovido_terreno_id, reaproveita sem duplicar
    if (recProspeccao.promovido_terreno_id) {
      try {
        const recExistente = await pb
          .collection('terrenos')
          .getOne(recProspeccao.promovido_terreno_id)
        return {
          success: true,
          terreno_id: recExistente.id,
          titulo: (recExistente as { titulo?: string }).titulo || titulo,
          mensagem: 'Terreno já havia sido promovido para o Pipeline Principal',
        }
      } catch {
        /* Se o ID não existe mais no Pipeline, continua para recriar/vincular */
      }
    }

    // Idempotência B: Verificar se já existe um terreno no Pipeline com o mesmo título na origem Prospecção Web
    try {
      const escapeTitulo = titulo.replace(/'/g, "\\'")
      const listaExistentes = await pb.collection('terrenos').getList(1, 1, {
        filter: `origem_lead = 'Prospecção Web' && titulo = '${escapeTitulo}'`,
        sort: '-created',
      })
      if (listaExistentes.items.length > 0) {
        const existente = listaExistentes.items[0]
        // Atualiza a prospecção para vincular
        await pb.collection('terrenos_prospeccao').update(prospeccaoId, {
          status: 'promovido',
          promovido_terreno_id: existente.id,
          promovido_em: hojeData,
        })
        return {
          success: true,
          terreno_id: existente.id,
          titulo: (existente as { titulo?: string }).titulo || titulo,
          mensagem: 'Terreno já existente no Pipeline Principal reaproveitado sem duplicação',
        }
      }
    } catch (e) {
      console.warn('[promoverTerrenoParaPipeline] Aviso na checagem de duplicidade por título:', e)
    }

    // 1. Criação do novo card no Pipeline em 'Recebimento' (gera entrada inicial no historico_fases via hook)
    const novoTerreno = await pb.collection('terrenos').create({
      titulo,
      corretor_nome: corretorNome,
      corretor_empresa: fonte,
      endereco: enderecoFormatado,
      fase: 'Recebimento',
      prioridade: 'Média',
      cidade,
      estado,
      area_parana: estado.toUpperCase() === 'PR',
      area_m2: area > 0 ? area : null,
      preco: preco > 0 ? preco : null,
      valor_m2_terreno: valorM2 > 0 ? valorM2 : null,
      origem_lead: 'Prospecção Web',
      descricao: `Promovido da Prospecção Web (${fonte})${linkAnuncio ? `\nLink original: ${linkAnuncio}` : ''}`,
      observacao: `Origem: Prospecção Web (${fonte})${linkAnuncio ? ` | Link: ${linkAnuncio}` : ''}`,
    })

    // 2. Transiciona imediatamente para 'Qualificação' (gera transição Recebimento -> Qualificação no historico_fases)
    try {
      await pb.collection('terrenos').update(novoTerreno.id, {
        fase: 'Qualificação',
      })
    } catch (faseErr) {
      console.warn(
        '[promoverTerrenoParaPipeline] Aviso ao atualizar fase para Qualificação no fallback:',
        faseErr,
      )
    }

    // Atualiza status do registro de prospecção
    try {
      await pb.collection('terrenos_prospeccao').update(prospeccaoId, {
        status: 'promovido',
        promovido_terreno_id: novoTerreno.id,
        promovido_em: hojeData,
      })
    } catch (updateErr) {
      console.warn(
        '[promoverTerrenoParaPipeline] Aviso ao atualizar terreno_prospeccao:',
        updateErr,
      )
    }

    return {
      success: true,
      terreno_id: novoTerreno.id,
      titulo,
      mensagem: 'Terreno promovido para o Pipeline Principal (Qualificação) com sucesso.',
    }
  } catch (fallbackErr: unknown) {
    const errorDetails =
      (fallbackErr as { data?: { message?: string } })?.data?.message ||
      (fallbackErr as { message?: string })?.message ||
      String(fallbackErr)
    console.error('[promoverTerrenoParaPipeline] Falha no fallback direto:', errorDetails)
    throw new Error(`Não foi possível promover o terreno: ${errorDetails}`)
  }
}

export function observarTerrenosProspeccao(onChange: () => void): () => void {
  let unsubscribeFn: (() => Promise<void>) | undefined
  let cancelled = false
  let retryTimeout: ReturnType<typeof setTimeout> | undefined

  const connect = (attempt = 0) => {
    if (cancelled) return
    pb.collection('terrenos_prospeccao')
      .subscribe('*', () => {
        onChange()
      })
      .then((unsub) => {
        if (cancelled) {
          unsub().catch(() => {})
        } else {
          unsubscribeFn = unsub
        }
      })
      .catch((err) => {
        if (cancelled) return
        const delay = Math.min(1000 * Math.pow(2, attempt), 10000)
        console.warn(
          '[observarTerrenosProspeccao] Erro no realtime, retentando em ' + delay + 'ms:',
          err,
        )
        retryTimeout = setTimeout(() => connect(attempt + 1), delay)
      })
  }

  connect()

  return () => {
    cancelled = true
    if (retryTimeout) clearTimeout(retryTimeout)
    if (unsubscribeFn) {
      unsubscribeFn().catch(() => {})
    } else {
      pb.collection('terrenos_prospeccao')
        .unsubscribe('*')
        .catch(() => {})
    }
  }
}
