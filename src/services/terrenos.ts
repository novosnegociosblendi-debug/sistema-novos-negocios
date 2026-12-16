import pb from '@/lib/pocketbase/client'
import { comRetry, listarPaginado } from '@/lib/pocketbase/paginate'
import type {
  Comentario,
  DadosProposta,
  Documento,
  HistoricoFase,
  PropostaRegistrada,
  Terreno,
  TerrenoInput,
  TipoDocumento,
} from '@/types/terreno'
import {
  FASES,
  MOTIVOS_DESCARTE_QUALIFICACAO,
  MOTIVOS_DESCARTE_ESTUDO,
  MOTIVOS_DESCARTE_PROPOSTA,
  MOTIVOS_DESCARTE_CONTRATO,
  FORMATOS_PAGAMENTO_PROPOSTA,
  FORMATOS_GARANTIA_CAIXA,
  CONDICOES_NEGOCIACAO,
} from '@/types/terreno'

export async function listarTerrenos(): Promise<Terreno[]> {
  // Paginação progressiva (máx. 300 por requisição): consultas de 1.000+ registros
  // de uma vez travavam o backend 30s+ e falhavam com 400.
  return listarPaginado<Terreno>('terrenos', { sort: '-updated' })
}

export async function buscarTerrenosSemantica(query: string): Promise<Terreno[]> {
  const payload = await pb.send<Terreno[] | { items?: Terreno[] }>('/backend/v1/search/terrenos', {
    method: 'POST',
    body: JSON.stringify({ query, k: 50 }),
  })
  if (Array.isArray(payload)) return payload
  return Array.isArray(payload.items) ? payload.items : []
}

export async function criarTerreno(data: Partial<TerrenoInput>): Promise<Terreno> {
  const clean = sanitizarTerrenoPayload(data)
  return pb.collection('terrenos').create<Terreno>(clean)
}

export interface ImportacaoProgress {
  total: number
  processed: number
  successful: number
  failed: number
  currentTitle: string
}

export interface ImportacaoResult {
  total: number
  successful: number
  failed: number
  errors: Array<{ index: number; title: string; error: string }>
}

/**
 * Sanitiza rigorosamente o payload de um terreno de acordo com as regras exatas do PocketBase.
 * Isso garante que campos de tipos específicos (select, multiselect, email, date, number, url)
 * nunca enviem valores inválidos que resultem em erro 400.
 */
export function sanitizarTerrenoPayload(item: Partial<TerrenoInput>): Record<string, unknown> {
  const clean: Record<string, unknown> = {}

  // 1. Campos obrigatórios essenciais (nunca vazios)
  clean.titulo =
    item.titulo && String(item.titulo).trim() ? String(item.titulo).trim() : 'Terreno Importado'
  clean.corretor_nome =
    item.corretor_nome && String(item.corretor_nome).trim()
      ? String(item.corretor_nome).trim()
      : 'Não informado'
  clean.endereco =
    item.endereco && String(item.endereco).trim()
      ? String(item.endereco).trim()
      : 'Endereço a confirmar'

  // 2. Fase (select obrigatório com lista estrita)
  const faseVal = item.fase ? String(item.fase).trim() : 'Recebimento'
  const validFases = [
    'Recebimento',
    'Pré-Qualificação',
    'Qualificação',
    'Estudo de Implantação',
    'Proposta',
    'Contrato',
    'Negócio Fechado',
    'Descarte',
    'Descarte – Qualificação',
    'Descarte – Estudo de Implantação',
    'Descarte – Proposta',
    'Descarte – Contrato',
    'Descarte Qualificação',
    'Descarte Estudo',
    'Descarte Proposta',
    'Descarte Contrato',
  ]
  clean.fase = validFases.includes(faseVal) ? faseVal : 'Recebimento'

  // 3. Prioridade (select)
  if (item.prioridade && ['Alta', 'Média', 'Baixa'].includes(item.prioridade)) {
    clean.prioridade = item.prioridade
  } else {
    clean.prioridade = 'Média'
  }

  // 4. Campos de texto simples (só envia se não for vazio)
  const textFields: Array<keyof TerrenoInput> = [
    'corretor_empresa',
    'telefone',
    'cidade',
    'estado',
    'descricao',
    'origem_lead',
    'zoneamento',
    'max_pavimentos',
    'condicao_comercial',
    'area_liquida_obs',
    'topografia',
    'entorno',
    'infra_nao_incidente',
    'observacao',
    'fase_origem_descarte',
    'motivo_descarte',
    'viabilidade_previa',
    'pasta_servidor_onedrive',
    'tipologia',
    'resumo_negocio_fechado',
    'formato_garantia',
  ]

  for (const field of textFields) {
    const val = item[field]
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      clean[field] = String(val).trim()
    }
  }

  // 5. Booleans
  if (typeof item.area_parana === 'boolean') {
    clean.area_parana = item.area_parana
  }

  // 6. Selects de Sim / Não
  const simNaoFields: Array<keyof TerrenoInput> = [
    'primeira_vez',
    'cidade_estrategica',
    'area_liquida_minima',
    'documentacao_completa',
    'terreno_qualificado',
    'estudo_aprovado',
    'proposta_aceita',
    'contrato_assinado',
  ]

  for (const field of simNaoFields) {
    const val = item[field]
    if (val === 'Sim' || val === 'Não') {
      clean[field] = val
    }
  }

  // 7. qualificacao_resultado (select)
  if (
    item.qualificacao_resultado === 'Pré-Qualificado' ||
    item.qualificacao_resultado === 'Desqualificado'
  ) {
    clean.qualificacao_resultado = item.qualificacao_resultado
  }

  // 8. Campos Numéricos (somente números finitos válidos)
  const numberFields: Array<keyof TerrenoInput> = [
    'area_m2',
    'preco',
    'valor_medio_regiao',
    'num_uh',
    'valor_venda_medio_blendi',
    'custo_obra_m2',
    'margem_liquida_percentual',
    'valor_proposta',
    'valor_m2_terreno',
    'ticket_medio_proprietario',
    'ticket_medio_blendi',
    'vgv_empreendimento_blendi',
    'percentual_vgv',
    'valor_proposta_contrato',
    'percentual_permuta',
    'valor_final_terreno',
    'valor_final_m2',
    'valor_final_proposta_negocio',
  ]

  for (const field of numberFields) {
    const val = item[field]
    if (
      val !== undefined &&
      val !== null &&
      typeof val === 'number' &&
      !isNaN(val) &&
      isFinite(val)
    ) {
      clean[field] = val
    }
  }

  // 9. Datas (YYYY-MM-DD ou ISO)
  const dateFields: Array<keyof TerrenoInput> = [
    'descartado_em',
    'data_descarte',
    'data_solicitacao_viabilidade_concessionarias',
    'data_envio_estudo',
    'data_entrega_estudo',
    'data_envio_proposta',
    'data_envio_proprietario',
    'data_assinatura_contrato',
    'data_cadastro',
    'data_cadastro_original',
  ]

  for (const field of dateFields) {
    const val = item[field]
    if (val && typeof val === 'string' && /^\d{4}-\d{2}-\d{2}/.test(val)) {
      clean[field] = val.slice(0, 10)
    }
  }

  // 10. E-mail (validação regex)
  if (item.corretor_email && typeof item.corretor_email === 'string') {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (emailRegex.test(item.corretor_email.trim())) {
      clean.corretor_email = item.corretor_email.trim()
    }
  }

  // 11. URL
  if (item.link_trello && typeof item.link_trello === 'string') {
    if (/^https?:\/\/.+/i.test(item.link_trello.trim())) {
      clean.link_trello = item.link_trello.trim()
    }
  }

  // 12. Motivos de Descarte específicos por fase
  if (item.motivo_descarte_qualificacao) {
    const v = String(item.motivo_descarte_qualificacao).trim()
    const match = MOTIVOS_DESCARTE_QUALIFICACAO.find((m) => m.toLowerCase() === v.toLowerCase())
    if (match) clean.motivo_descarte_qualificacao = match
    else clean.motivo_descarte_qualificacao = 'Outros'
  }

  if (item.motivo_descarte_estudo) {
    const v = String(item.motivo_descarte_estudo).trim()
    const match = MOTIVOS_DESCARTE_ESTUDO.find((m) => m.toLowerCase() === v.toLowerCase())
    if (match) clean.motivo_descarte_estudo = match
    else clean.motivo_descarte_estudo = 'Outros'
  }

  if (item.motivo_descarte_proposta) {
    const v = String(item.motivo_descarte_proposta).trim()
    const match = MOTIVOS_DESCARTE_PROPOSTA.find((m) => m.toLowerCase() === v.toLowerCase())
    if (match) clean.motivo_descarte_proposta = match
    else clean.motivo_descarte_proposta = 'Outros'
  }

  if (item.motivo_descarte_contrato) {
    const v = String(item.motivo_descarte_contrato).trim()
    const match = MOTIVOS_DESCARTE_CONTRATO.find((m) => m.toLowerCase() === v.toLowerCase())
    if (match) clean.motivo_descarte_contrato = match
    else clean.motivo_descarte_contrato = 'Outros'
  }

  // 13. Multiselects (formato_pagamento & formato_garantia_caixa) - ARRAY DE STRINGS
  if (item.formato_pagamento) {
    const list = Array.isArray(item.formato_pagamento)
      ? item.formato_pagamento
      : [item.formato_pagamento]
    const valid: string[] = []
    for (const p of list) {
      const match = FORMATOS_PAGAMENTO_PROPOSTA.find(
        (f) => f.toLowerCase() === String(p).trim().toLowerCase(),
      )
      if (match && !valid.includes(match)) valid.push(match)
    }
    clean.formato_pagamento = valid
  } else {
    clean.formato_pagamento = []
  }

  if (item.formato_garantia_caixa) {
    const list = Array.isArray(item.formato_garantia_caixa)
      ? item.formato_garantia_caixa
      : [item.formato_garantia_caixa]
    const valid: string[] = []
    for (const g of list) {
      const match = FORMATOS_GARANTIA_CAIXA.find(
        (f) => f.toLowerCase() === String(g).trim().toLowerCase(),
      )
      if (match && !valid.includes(match)) valid.push(match)
    }
    clean.formato_garantia_caixa = valid
  } else {
    clean.formato_garantia_caixa = []
  }

  // 14. Multiselect de condicao_negociacao (ARRAY DE STRINGS)
  if (item.condicao_negociacao) {
    const list = Array.isArray(item.condicao_negociacao)
      ? item.condicao_negociacao
      : typeof item.condicao_negociacao === 'string'
        ? item.condicao_negociacao.split(',').map((s) => s.trim())
        : []
    const valid: string[] = []
    for (const c of list) {
      const str = String(c).trim()
      const match = CONDICOES_NEGOCIACAO.find((opt) => opt.toLowerCase() === str.toLowerCase())
      if (match && !valid.includes(match)) {
        valid.push(match)
      } else if (!match && str && !valid.includes(str)) {
        // Preserva valores se vierem mapeados
        valid.push(str)
      }
    }
    clean.condicao_negociacao = valid
  } else {
    clean.condicao_negociacao = []
  }

  return clean
}

/**
 * Importa um lote de terrenos parseados do Pipefy para o PocketBase,
 * com garantia contra rate-limit (pequeno delay adaptativo) e criação de histórico.
 */
export async function importarLotePipefy(
  itens: Partial<
    TerrenoInput & {
      historico_fases_iniciais?: Array<{
        fase_anterior: string
        fase_nova: string
        created?: string
      }>
    }
  >[],
  onProgress?: (progress: ImportacaoProgress) => void,
): Promise<ImportacaoResult> {
  const result: ImportacaoResult = {
    total: itens.length,
    successful: 0,
    failed: 0,
    errors: [],
  }

  const userId = pb.authStore.record?.id || null

  for (let i = 0; i < itens.length; i++) {
    const item = itens[i]
    const { historico_fases_iniciais, ...terrenoData } = item

    if (onProgress) {
      onProgress({
        total: itens.length,
        processed: i + 1,
        successful: result.successful,
        failed: result.failed,
        currentTitle: terrenoData.titulo || `Terreno #${i + 1}`,
      })
    }

    try {
      const cleanData = sanitizarTerrenoPayload(terrenoData)

      // Criação do terreno no PocketBase
      const createdTerreno = await pb.collection('terrenos').create<Terreno>(cleanData)
      result.successful++

      // Se houver histórico de fases mapeado do Pipefy, salva no historico_fases
      if (historico_fases_iniciais && historico_fases_iniciais.length > 0 && userId) {
        for (const hist of historico_fases_iniciais) {
          try {
            await pb.collection('historico_fases').create({
              terreno: createdTerreno.id,
              fase_anterior: hist.fase_anterior || '',
              fase_nova: hist.fase_nova || 'Recebimento',
              alterado_por: userId,
            })
          } catch (histErr) {
            console.warn(
              'Erro ao salvar histórico de fase para terreno:',
              createdTerreno.id,
              histErr,
            )
          }
        }
      }

      // Pequeno throttle de 35ms a cada requisição para evitar 429 Too Many Requests em lotes grandes
      if (i > 0 && i % 5 === 0) {
        await new Promise((resolve) => setTimeout(resolve, 35))
      }
    } catch (err: unknown) {
      result.failed++
      const msg = err instanceof Error ? err.message : String(err)
      result.errors.push({
        index: i + 1,
        title: terrenoData.titulo || `Linha ${i + 1}`,
        error: msg,
      })
    }
  }

  return result
}

export async function atualizarTerreno(id: string, data: Partial<Terreno>): Promise<Terreno> {
  return pb.collection('terrenos').update<Terreno>(id, data)
}

/**
 * Exclui DEFINITIVAMENTE o terreno do pipeline (coleção `terrenos`), junto dos
 * registros dependentes (comentários, documentos com arquivos e histórico de
 * fases). Endpoint administrativo no backend: exige role = 'admin'.
 */
export async function excluirTerreno(id: string): Promise<void> {
  await pb.send('/backend/v1/terrenos/excluir', {
    method: 'POST',
    body: JSON.stringify({ id }),
  })
}

export interface DescartarTerrenoParams {
  terrenoId: string
  faseOrigem: string
  faseDestino: string
  motivo: string
  dadosAtuais?: Partial<Terreno>
  reciclado?: boolean
}

export async function descartarOportunidade({
  terrenoId,
  faseOrigem,
  faseDestino,
  motivo,
  dadosAtuais = {},
  reciclado = false,
}: DescartarTerrenoParams): Promise<Terreno> {
  const agora = new Date().toISOString()
  const payload: Partial<Terreno> = {
    ...dadosAtuais,
    fase: faseDestino,
    fase_origem_descarte: faseOrigem,
    motivo_descarte: motivo,
    data_descarte: agora,
    descartado_em: agora,
    qualificacao_resultado: 'Desqualificado',
    reciclado: reciclado,
    reciclado_em: reciclado ? agora : undefined,
    descartado_definitivo: false,
  }

  if (faseOrigem.includes('Qualificação')) {
    payload.terreno_qualificado = 'Não'
    payload.motivo_descarte_qualificacao = motivo
  } else if (faseOrigem.includes('Estudo')) {
    payload.estudo_aprovado = 'Não'
    payload.motivo_descarte_estudo = motivo
  } else if (faseOrigem.includes('Proposta')) {
    payload.proposta_aceita = 'Não'
    payload.motivo_descarte_proposta = motivo
  } else if (faseOrigem.includes('Contrato')) {
    payload.contrato_assinado = 'Não'
    payload.motivo_descarte_contrato = motivo
  }

  return pb.collection('terrenos').update<Terreno>(terrenoId, payload)
}

export async function reciclarTerrenoPipeline(
  terrenoId: string,
  faseOrigem?: string,
  motivo?: string,
  dadosAtuais?: Partial<Terreno>,
): Promise<Terreno> {
  const agora = new Date().toISOString()
  const origem =
    faseOrigem || dadosAtuais?.fase_origem_descarte || dadosAtuais?.fase || 'Qualificação'
  const motivoFinal =
    motivo ||
    dadosAtuais?.motivo_descarte ||
    dadosAtuais?.motivo_descarte_qualificacao ||
    'Enviado para Reciclagem'

  let faseDestino = 'Descarte – Qualificação'
  if (origem.includes('Estudo')) faseDestino = 'Descarte – Estudo de Implantação'
  else if (origem.includes('Proposta')) faseDestino = 'Descarte – Proposta'
  else if (origem.includes('Contrato')) faseDestino = 'Descarte – Contrato'

  return descartarOportunidade({
    terrenoId,
    faseOrigem: origem,
    faseDestino,
    motivo: motivoFinal,
    dadosAtuais,
    reciclado: true,
  })
}

export async function reativarTerrenoPipeline(
  terrenoId: string,
  faseDestino?: string,
  dadosAtuais?: Partial<Terreno>,
): Promise<Terreno> {
  const agora = new Date().toISOString()
  const faseParaVoltar =
    faseDestino ||
    (dadosAtuais?.fase_origem_descarte && !dadosAtuais.fase_origem_descarte.includes('Descarte')
      ? dadosAtuais.fase_origem_descarte
      : 'Qualificação')

  const cicloAtual = Number(dadosAtuais?.ciclo_reciclagem || 0) + 1
  const historicoAnterior = Array.isArray(dadosAtuais?.historico_reciclagem)
    ? [...dadosAtuais.historico_reciclagem]
    : []

  const dataOriginal =
    dadosAtuais?.data_cadastro_original ||
    dadosAtuais?.data_cadastro ||
    dadosAtuais?.created ||
    agora

  historicoAnterior.push({
    ido_em: dadosAtuais?.reciclado_em || dadosAtuais?.descartado_em || dadosAtuais?.data_descarte,
    voltou_em: agora,
    acao: 'reativar',
    origem: 'Pipeline',
    fase_destino: faseParaVoltar,
    motivo: dadosAtuais?.motivo_descarte || '',
    data_cadastro_original: dataOriginal,
  })

  const updated = await pb.collection('terrenos').update<Terreno>(terrenoId, {
    fase: faseParaVoltar,
    qualificacao_resultado: 'Pré-Qualificado',
    terreno_qualificado: 'Sim',
    reciclado: false,
    reciclado_em: '',
    descartado_definitivo: false,
    descartado_definitivo_em: '',
    // Atualiza data de cadastro para o momento da reativação e preserva a original
    data_cadastro: agora,
    data_cadastro_original: dataOriginal,
    // Lastro permanente
    passou_reciclagem: true,
    ciclo_reciclagem: cicloAtual,
    historico_reciclagem: historicoAnterior,
    recuperado_em: agora,
    recuperado_motivo: `Reativado da Reciclagem para "${faseParaVoltar}"`,
  })

  // Registra movimentação em historico_fases para lastrear a data da transição
  try {
    const userId = pb.authStore.record?.id
    await pb.collection('historico_fases').create({
      terreno: terrenoId,
      fase_anterior: dadosAtuais?.fase || 'Reciclagem',
      fase_nova: faseParaVoltar,
      alterado_por: userId || null,
    })
  } catch (errHist) {
    console.warn('Erro ao registrar histórico de fase na reativação do pipeline:', errHist)
  }

  return updated
}

export async function qualificarTerrenoPipeline(
  terrenoId: string,
  dadosAtuais?: Partial<Terreno>,
): Promise<Terreno> {
  const agora = new Date().toISOString()
  const cicloAtual = Number(dadosAtuais?.ciclo_reciclagem || 0) + 1
  const historicoAnterior = Array.isArray(dadosAtuais?.historico_reciclagem)
    ? [...dadosAtuais.historico_reciclagem]
    : []

  const dataOriginal =
    dadosAtuais?.data_cadastro_original ||
    dadosAtuais?.data_cadastro ||
    dadosAtuais?.created ||
    agora

  historicoAnterior.push({
    ido_em: dadosAtuais?.reciclado_em || dadosAtuais?.descartado_em || dadosAtuais?.data_descarte,
    voltou_em: agora,
    acao: 'qualificar',
    origem: 'Pipeline',
    fase_destino: 'Qualificação',
    motivo: dadosAtuais?.motivo_descarte || '',
    data_cadastro_original: dataOriginal,
  })

  const updated = await pb.collection('terrenos').update<Terreno>(terrenoId, {
    fase: 'Qualificação',
    qualificacao_resultado: 'Pré-Qualificado',
    terreno_qualificado: 'Sim',
    reciclado: false,
    reciclado_em: '',
    descartado_definitivo: false,
    descartado_definitivo_em: '',
    // Atualiza data de cadastro para o momento da reativação e preserva a original
    data_cadastro: agora,
    data_cadastro_original: dataOriginal,
    // Lastro permanente
    passou_reciclagem: true,
    ciclo_reciclagem: cicloAtual,
    historico_reciclagem: historicoAnterior,
    recuperado_em: agora,
    recuperado_motivo: 'Qualificado diretamente da Reciclagem',
  })

  // Registra movimentação em historico_fases para lastrear a data da transição
  try {
    const userId = pb.authStore.record?.id
    await pb.collection('historico_fases').create({
      terreno: terrenoId,
      fase_anterior: dadosAtuais?.fase || 'Reciclagem',
      fase_nova: 'Qualificação',
      alterado_por: userId || null,
    })
  } catch (errHist) {
    console.warn('Erro ao registrar histórico de fase na qualificação do pipeline:', errHist)
  }

  return updated
}

export async function descartarDefinitivoTerrenoPipeline(terrenoId: string): Promise<Terreno> {
  const agora = new Date().toISOString()
  return pb.collection('terrenos').update<Terreno>(terrenoId, {
    reciclado: false,
    descartado_definitivo: true,
    descartado_definitivo_em: agora,
  })
}

export async function listarComentarios(terrenoId: string): Promise<Comentario[]> {
  return listarPaginado<Comentario>('comentarios', {
    filter: pb.filter('terreno = {:terreno}', { terreno: terrenoId }),
    sort: '-created',
    expand: 'user',
  })
}

export async function adicionarComentario(
  terrenoId: string,
  conteudo: string,
): Promise<Comentario> {
  const userId = pb.authStore.record?.id
  if (!userId) throw new Error('Sessão expirada')
  return pb.collection('comentarios').create<Comentario>({
    terreno: terrenoId,
    user: userId,
    conteudo,
  })
}

export async function listarDocumentos(terrenoId: string): Promise<Documento[]> {
  return listarPaginado<Documento>('documentos', {
    filter: pb.filter('terreno = {:terreno}', { terreno: terrenoId }),
    sort: '-created',
  })
}

export async function enviarDocumentos(
  terrenoId: string,
  files: File[],
  tipo: TipoDocumento = 'outros',
): Promise<Documento | null> {
  if (!files.length) return null
  const data = new FormData()
  data.append('terreno', terrenoId)
  data.append('tipo', tipo)
  files.forEach((file) => data.append('arquivo', file))
  return pb.collection('documentos').create<Documento>(data)
}

export function urlDocumento(documento: Documento, arquivo: string): string {
  return pb.files.getURL(documento, arquivo)
}

export async function listarHistorico(terrenoId: string): Promise<HistoricoFase[]> {
  return listarPaginado<HistoricoFase>('historico_fases', {
    filter: pb.filter('terreno = {:terreno}', { terreno: terrenoId }),
    sort: 'created',
    expand: 'alterado_por',
  })
}

export async function listarTodosHistoricosFases(): Promise<HistoricoFase[]> {
  // Paginação progressiva (máx. 300 por requisição) pelo mesmo motivo de listarTerrenos
  return listarPaginado<HistoricoFase>('historico_fases', { sort: 'created' })
}

export type RealtimeTerrenoEvent = {
  action: 'create' | 'update' | 'delete'
  record: Terreno
}

export type RealtimeHistoricoEvent = {
  action: 'create' | 'update' | 'delete'
  record: HistoricoFase
}

export function observarTerrenos(
  onEvent: ((event: RealtimeTerrenoEvent) => void) | (() => void),
): () => void {
  let unsubscribeFn: (() => Promise<void>) | undefined
  let cancelled = false
  let retryTimeout: ReturnType<typeof setTimeout> | undefined

  const connect = (attempt = 0) => {
    if (cancelled) return
    pb.collection('terrenos')
      .subscribe<Terreno>('*', (e) => {
        if (cancelled) return
        if (typeof onEvent === 'function') {
          // Permite ser chamado como (event) ou sem argumentos ()
          onEvent({ action: e.action as 'create' | 'update' | 'delete', record: e.record })
        }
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
        console.warn('[observarTerrenos] Erro no realtime, retentando em ' + delay + 'ms:', err)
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
      pb.collection('terrenos')
        .unsubscribe('*')
        .catch(() => {})
    }
  }
}

export function observarHistoricoFases(
  onEvent: (event: RealtimeHistoricoEvent) => void,
): () => void {
  let unsubscribeFn: (() => Promise<void>) | undefined
  let cancelled = false
  let retryTimeout: ReturnType<typeof setTimeout> | undefined

  const connect = (attempt = 0) => {
    if (cancelled) return
    pb.collection('historico_fases')
      .subscribe<HistoricoFase>('*', (e) => {
        if (cancelled) return
        onEvent({ action: e.action as 'create' | 'update' | 'delete', record: e.record })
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
          '[observarHistoricoFases] Erro no realtime, retentando em ' + delay + 'ms:',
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
      pb.collection('historico_fases')
        .unsubscribe('*')
        .catch(() => {})
    }
  }
}

// ---------- Propostas realizadas (histórico de propostas do terreno) ----------
export async function listarPropostas(terrenoId: string): Promise<PropostaRegistrada[]> {
  return listarPaginado<PropostaRegistrada>('propostas_terreno', {
    filter: pb.filter('terreno = {:terreno}', { terreno: terrenoId }),
    sort: 'numero',
    expand: 'criado_por',
  })
}

export async function registrarProposta(
  terrenoId: string,
  dados: DadosProposta,
): Promise<PropostaRegistrada> {
  const userId = pb.authStore.record?.id
  if (!userId) throw new Error('Sessão expirada')
  return pb.collection('propostas_terreno').create<PropostaRegistrada>({
    terreno: terrenoId,
    dados,
    criado_por: userId,
  })
}

export async function excluirProposta(id: string): Promise<void> {
  await pb.collection('propostas_terreno').delete(id)
}

/** Baixa o conteúdo de um anexo (usado para ler planilhas de viabilidade) */
export async function baixarDocumento(documento: Documento, arquivo: string): Promise<ArrayBuffer> {
  const link = await pb.files.linkAssinado('documentos', documento.id, arquivo)
  const resp = await fetch(link)
  if (!resp.ok) throw new Error(`Não foi possível baixar "${arquivo}".`)
  return resp.arrayBuffer()
}
