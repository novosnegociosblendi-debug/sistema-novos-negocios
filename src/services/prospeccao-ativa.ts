import pb from '@/lib/pocketbase/client'
import { listarPaginado } from '@/lib/pocketbase/paginate'
import type {
  FaseProspeccaoAtiva,
  ItemAnexoMetadata,
  NovoTerrenoProspeccaoAtivaInput,
  TerrenoProspeccaoAtiva,
  TipoDocumentoProspeccao,
} from '@/types/prospeccao-ativa'

export const COLLECTION_PROSPECCAO_ATIVA = 'terrenos_prospeccao_ativa'

export async function listarTerrenosProspeccaoAtiva(): Promise<TerrenoProspeccaoAtiva[]> {
  // Paginação progressiva (máx. 300 por requisição): a consulta única de 1.000+
  // registros demorava 43s no publicado e falhava com 400.
  return listarPaginado<TerrenoProspeccaoAtiva>(COLLECTION_PROSPECCAO_ATIVA, { sort: '-created' })
}

export async function criarTerrenoProspeccaoAtiva(
  input: NovoTerrenoProspeccaoAtivaInput | FormData,
): Promise<TerrenoProspeccaoAtiva> {
  if (input instanceof FormData) {
    return pb.collection(COLLECTION_PROSPECCAO_ATIVA).create<TerrenoProspeccaoAtiva>(input)
  }

  const areaTotal =
    input.area_total_m2 !== undefined && input.area_total_m2 !== null
      ? Number(input.area_total_m2)
      : input.area_m2 !== undefined && input.area_m2 !== null
        ? Number(input.area_m2)
        : null

  const payload: Record<string, unknown> = {
    ...input,
    fase: input.fase || 'Terreno Mapeado',
    area_total_m2: areaTotal,
    area_m2: areaTotal,
    valor_terreno: input.valor_terreno ? Number(input.valor_terreno) : null,
    valor_m2: input.valor_m2 ? Number(input.valor_m2) : null,
  }

  return pb.collection(COLLECTION_PROSPECCAO_ATIVA).create<TerrenoProspeccaoAtiva>(payload)
}

/**
 * Upload de um ou múltiplos anexos para o terreno de prospecção ativa.
 * Adiciona aos anexos já existentes sem apagar os anteriores, e atualiza os metadados.
 */
export async function anexarDocumentosProspeccaoAtiva(
  terrenoId: string,
  arquivosComTipo: Array<{
    file: File
    tipo: TipoDocumentoProspeccao
    outroDescricao?: string
  }>,
): Promise<TerrenoProspeccaoAtiva> {
  if (!arquivosComTipo.length) {
    return pb.collection(COLLECTION_PROSPECCAO_ATIVA).getOne<TerrenoProspeccaoAtiva>(terrenoId)
  }

  const atual = await pb
    .collection(COLLECTION_PROSPECCAO_ATIVA)
    .getOne<TerrenoProspeccaoAtiva>(terrenoId)

  const formData = new FormData()

  // No PocketBase, enviar campo de arquivo em FormData adiciona novos arquivos (ou substitui dependendo do modo).
  // Para anexos múltiplos existentes, no PocketBase SDK:
  // appending repeatedly to 'anexos' will add them.
  for (const item of arquivosComTipo) {
    formData.append('anexos', item.file)
  }

  // Prepara novos metadados temporários
  const metadataExistente: ItemAnexoMetadata[] = Array.isArray(atual.anexos_metadata)
    ? [...atual.anexos_metadata]
    : []

  const agoraIso = new Date().toISOString()
  const novosMeta: ItemAnexoMetadata[] = arquivosComTipo.map((item) => ({
    nomeArquivoPocketbase: '', // Será sincronizado após o retorno do PB
    nomeOriginal: item.file.name,
    tipo: item.tipo,
    outroDescricao: item.outroDescricao || '',
    tamanhoBytes: item.file.size,
    criadoEm: agoraIso,
  }))

  const recordAtualizado = await pb
    .collection(COLLECTION_PROSPECCAO_ATIVA)
    .update<TerrenoProspeccaoAtiva>(terrenoId, formData)

  // Agora que o record foi salvo, os arquivos em `recordAtualizado.anexos` foram gerados com nomes PB
  const listaAnexosFinal = Array.isArray(recordAtualizado.anexos)
    ? recordAtualizado.anexos
    : recordAtualizado.anexos
      ? [recordAtualizado.anexos]
      : []

  // Associar os arquivos recém-adicionados que ainda não estão mapeados
  const nomesPbJaMapeados = new Set(metadataExistente.map((m) => m.nomeArquivoPocketbase))
  const arquivosSemMapeamento = listaAnexosFinal.filter((nomePb) => !nomesPbJaMapeados.has(nomePb))

  let indexNovos = 0
  for (const nomePb of arquivosSemMapeamento) {
    if (indexNovos < novosMeta.length) {
      novosMeta[indexNovos].nomeArquivoPocketbase = nomePb
      indexNovos++
    }
  }

  const metadataFinal = [...metadataExistente, ...novosMeta]

  return pb.collection(COLLECTION_PROSPECCAO_ATIVA).update<TerrenoProspeccaoAtiva>(terrenoId, {
    anexos_metadata: metadataFinal,
  })
}

/**
 * Atualiza o tipo (badge) ou descrição de um anexo específico já salvo no terreno.
 * Salva imediatamente em anexos_metadata.
 */
export async function atualizarTipoAnexoProspeccaoAtiva(
  terrenoId: string,
  nomeArquivoPocketbase: string,
  novoTipo: TipoDocumentoProspeccao,
  novaDescricao?: string,
): Promise<TerrenoProspeccaoAtiva> {
  const atual = await pb
    .collection(COLLECTION_PROSPECCAO_ATIVA)
    .getOne<TerrenoProspeccaoAtiva>(terrenoId)

  const metadataAtual: ItemAnexoMetadata[] = Array.isArray(atual.anexos_metadata)
    ? atual.anexos_metadata
    : []

  let alterou = false
  const novoMetadata = metadataAtual.map((item) => {
    if (
      item.nomeArquivoPocketbase === nomeArquivoPocketbase ||
      item.nomeOriginal === nomeArquivoPocketbase
    ) {
      alterou = true
      return {
        ...item,
        tipo: novoTipo,
        outroDescricao: novoTipo === 'Outro' ? (novaDescricao ?? item.outroDescricao ?? '') : '',
      }
    }
    return item
  })

  // Se não existia item no metadata para esse arquivo (ex: legado), cria uma entrada
  if (!alterou) {
    novoMetadata.push({
      nomeArquivoPocketbase,
      nomeOriginal: nomeArquivoPocketbase,
      tipo: novoTipo,
      outroDescricao: novoTipo === 'Outro' ? (novaDescricao ?? '') : '',
      criadoEm: new Date().toISOString(),
    })
  }

  return pb.collection(COLLECTION_PROSPECCAO_ATIVA).update<TerrenoProspeccaoAtiva>(terrenoId, {
    anexos_metadata: novoMetadata,
  })
}

/**
 * Remove um anexo específico de um terreno de prospecção ativa.
 * No PocketBase, passa 'anexos-' com o nome do arquivo a remover.
 */
export async function excluirAnexoProspeccaoAtiva(
  terrenoId: string,
  nomeArquivoPocketbase: string,
): Promise<TerrenoProspeccaoAtiva> {
  const atual = await pb
    .collection(COLLECTION_PROSPECCAO_ATIVA)
    .getOne<TerrenoProspeccaoAtiva>(terrenoId)

  const metadataAtual: ItemAnexoMetadata[] = Array.isArray(atual.anexos_metadata)
    ? atual.anexos_metadata
    : []

  const novosMetadata = metadataAtual.filter(
    (m) =>
      m.nomeArquivoPocketbase !== nomeArquivoPocketbase && m.nomeOriginal !== nomeArquivoPocketbase,
  )

  const formData = new FormData()
  formData.append('anexos-', nomeArquivoPocketbase)
  formData.append('anexos_metadata', JSON.stringify(novosMetadata))

  return pb
    .collection(COLLECTION_PROSPECCAO_ATIVA)
    .update<TerrenoProspeccaoAtiva>(terrenoId, formData)
}

/**
 * Retorna a URL para download ou visualização de um arquivo de anexo da Prospecção Ativa.
 */
export function urlAnexoProspeccaoAtiva(
  terreno: TerrenoProspeccaoAtiva,
  nomeArquivoPocketbase: string,
): string {
  return pb.files.getURL(terreno, nomeArquivoPocketbase)
}

export async function atualizarTerrenoProspeccaoAtiva(
  id: string,
  dados: Partial<TerrenoProspeccaoAtiva> | FormData,
): Promise<TerrenoProspeccaoAtiva> {
  return pb.collection(COLLECTION_PROSPECCAO_ATIVA).update<TerrenoProspeccaoAtiva>(id, dados)
}

export async function excluirTerrenoProspeccaoAtiva(id: string): Promise<boolean> {
  return pb.collection(COLLECTION_PROSPECCAO_ATIVA).delete(id)
}

/**
 * Validação de transição de fase conforme fluxo do Pipefy:
 * - Mapeado → Enviado - Parceiro
 * - Enviado - Parceiro → Enviado - Parceiro 2, Qualificação ou Descartado
 * - Enviado - Parceiro 2 → Qualificação ou Descartado
 * - Qualificação → Qualificado (quando terreno_qualificado = Sim) ou Descartado (ou voltar para Enviado - Parceiro)
 * - Descartado → permite voltar para a fase de origem
 */
export function podeMoverFase(
  faseOrigem: FaseProspeccaoAtiva,
  faseDestino: FaseProspeccaoAtiva,
  terreno?: TerrenoProspeccaoAtiva,
): { permitido: boolean; motivo?: string } {
  if (faseOrigem === faseDestino) return { permitido: true }

  // Sempre permite ir para Descartado
  if (faseDestino === 'Descartado') return { permitido: true }

  if (faseOrigem === 'Terreno Mapeado') {
    if (faseDestino === 'Enviado - Parceiro') return { permitido: true }
    return {
      permitido: false,
      motivo: 'Terrenos mapeados devem ser enviados primeiro para o Parceiro 1.',
    }
  }

  if (faseOrigem === 'Enviado - Parceiro') {
    if (faseDestino === 'Enviado - Parceiro 2' || faseDestino === 'Qualificação') {
      return { permitido: true }
    }
    return {
      permitido: false,
      motivo:
        'De "Enviado - Parceiro", o card pode avançar para "Enviado - Parceiro 2", "Qualificação" ou "Descartado".',
    }
  }

  if (faseOrigem === 'Enviado - Parceiro 2') {
    if (faseDestino === 'Qualificação') return { permitido: true }
    return {
      permitido: false,
      motivo: 'De "Enviado - Parceiro 2", o card pode avançar para "Qualificação" ou "Descartado".',
    }
  }

  if (faseOrigem === 'Qualificação') {
    if (faseDestino === 'Qualificado') {
      if (terreno && terreno.terreno_qualificado !== 'Sim') {
        return {
          permitido: false,
          motivo:
            'Para mover para Qualificado, o campo "Terreno está qualificado?" deve ser preenchido como "Sim".',
        }
      }
      return { permitido: true }
    }
    if (faseDestino === 'Enviado - Parceiro') return { permitido: true }
    return {
      permitido: false,
      motivo:
        'Da "Qualificação", o card só vai para "Qualificado" (se qualificado = Sim), "Descartado" ou voltar para "Enviado - Parceiro".',
    }
  }

  if (faseOrigem === 'Descartado') {
    // Permite reativar para a fase anterior ou Terreno Mapeado
    return { permitido: true }
  }

  if (faseOrigem === 'Qualificado') {
    // Já no pipeline, permite ajustes
    return { permitido: true }
  }

  return { permitido: true }
}

/**
 * Move a fase do terreno no Kanban. Se for movido para 'Qualificado',
 * o hook do backend cuidará de criar o terreno no Pipeline principal na coluna Qualificado.
 * Também mantém garantia client-side caso o backend oscile.
 */
export async function moverFaseProspeccaoAtiva(
  terreno: TerrenoProspeccaoAtiva,
  novaFase: FaseProspeccaoAtiva,
  opcoesExtras?: {
    motivo_descarte?: string
    motivo_descarte_detalhe?: string
    terreno_qualificado?: 'Sim' | 'Não' | string
  },
): Promise<TerrenoProspeccaoAtiva> {
  const patch: Record<string, unknown> = {
    fase: novaFase,
  }

  if (terreno.fase && terreno.fase !== novaFase && terreno.fase !== 'Descartado') {
    patch.fase_anterior = terreno.fase
  }

  // Se estiver passando para Parceiro 2 e o parceiro 2 não tiver dados,
  // copia os dados do parceiro 1 como ponto de partida editável
  if (novaFase === 'Enviado - Parceiro 2' && !terreno.parceiro_2_nome && terreno.parceiro_1_nome) {
    patch.parceiro_2_nome = terreno.parceiro_1_nome
    patch.parceiro_2_celular = terreno.parceiro_1_celular || ''
  }

  // Se estiver indo para Descartado
  if (novaFase === 'Descartado') {
    patch.descartado_em = new Date().toISOString()
    if (opcoesExtras?.motivo_descarte) {
      patch.motivo_descarte = opcoesExtras.motivo_descarte
    }
    if (opcoesExtras?.motivo_descarte_detalhe) {
      patch.motivo_descarte_detalhe = opcoesExtras.motivo_descarte_detalhe
    }
  } else {
    patch.reciclado = false
    patch.descartado_definitivo = false
  }

  if (opcoesExtras?.terreno_qualificado) {
    patch.terreno_qualificado = opcoesExtras.terreno_qualificado
  }

  const updated = await pb
    .collection(COLLECTION_PROSPECCAO_ATIVA)
    .update<TerrenoProspeccaoAtiva>(terreno.id, patch)

  // Garantia do lado cliente: se moveu para Qualificado e não possui promovido_pipeline_id
  if (novaFase === 'Qualificado' && !updated.promovido_pipeline_id) {
    try {
      const area = updated.area_total_m2 || updated.area_m2 || 0
      const preco = updated.valor_terreno || 0
      const link = updated.link_anuncio || ''
      const municipio = updated.municipio || 'Londrina'
      const parceiroEscolhido =
        updated.parceiro_que_retornou === 'parceiro_2'
          ? 2
          : updated.parceiro_que_retornou === 'parceiro_1'
            ? 1
            : updated.parceiro_2_nome
              ? 2
              : 1
      const parceiroNome =
        (parceiroEscolhido === 2 ? updated.parceiro_2_nome : updated.parceiro_1_nome) ||
        updated.parceiro_1_nome ||
        updated.parceiro_2_nome ||
        updated.nome_completo ||
        'Prospecção Ativa'
      const parceiroCel =
        (parceiroEscolhido === 2 ? updated.parceiro_2_celular : updated.parceiro_1_celular) ||
        updated.parceiro_1_celular ||
        updated.parceiro_2_celular ||
        updated.telefone ||
        ''

      let enderecoCompleto = updated.endereco || ''
      if (!enderecoCompleto) {
        enderecoCompleto = `${municipio} - PR`
      } else if (!enderecoCompleto.toLowerCase().includes(municipio.toLowerCase())) {
        enderecoCompleto = `${enderecoCompleto}, ${municipio} - PR`
      }

      let numUh = 0
      if (updated.quantidade_unidades) {
        const m = updated.quantidade_unidades.match(/\d+/)
        if (m) numUh = parseInt(m[0], 10)
      }

      const obsArray = [
        'Origem: Prospecção Ativa. Promovido para a coluna Qualificado no Pipeline.',
      ]
      if (updated.observacoes_terreno) obsArray.push(`Obs: ${updated.observacoes_terreno}`)
      if (updated.documentacao_observacoes)
        obsArray.push(`Documentação: ${updated.documentacao_observacoes}`)
      if (updated.quantidade_unidades) obsArray.push(`Qtd unidades: ${updated.quantidade_unidades}`)

      const novoTerrenoPipeline = await pb.collection('terrenos').create({
        titulo: updated.titulo,
        fase: 'Qualificado',
        prioridade: 'Alta',
        origem_lead: 'Prospecção Ativa',
        corretor_nome: parceiroNome,
        corretor_empresa: updated.empresa || '',
        corretor_email: updated.email || '',
        telefone: parceiroCel,
        cidade: municipio,
        estado: 'PR',
        area_parana: true,
        endereco: enderecoCompleto,
        area_m2: area > 0 ? area : null,
        preco: preco > 0 ? preco : null,
        terreno_qualificado: updated.terreno_qualificado || 'Sim',
        qualificacao_resultado: 'Pré-Qualificado',
        entorno: updated.entorno_terreno || '',
        documentacao_completa: updated.documentacao_completa || 'Sim',
        viabilidade_previa: updated.viabilidade || '',
        num_uh: numUh > 0 ? numUh : null,
        descricao: link
          ? `Terreno qualificado vindo da Prospecção Ativa. Link original: ${link}`
          : 'Terreno qualificado vindo da Prospecção Ativa.',
        observacao: obsArray.join('\n'),
      })

      const recFinal = await pb
        .collection(COLLECTION_PROSPECCAO_ATIVA)
        .update<TerrenoProspeccaoAtiva>(terreno.id, {
          promovido_pipeline_id: novoTerrenoPipeline.id,
          promovido_pipeline_em: new Date().toISOString().slice(0, 10),
        })

      return recFinal
    } catch (e) {
      console.warn('Falha na garantia do cliente para qualificação: ', e)
    }
  }

  return updated
}

export async function reciclarTerrenoProspeccaoAtiva(
  terreno: TerrenoProspeccaoAtiva,
  motivo?: string,
): Promise<TerrenoProspeccaoAtiva> {
  const agora = new Date().toISOString()
  const patch: Record<string, unknown> = {
    fase: 'Descartado',
    reciclado: true,
    reciclado_em: agora,
    descartado_em: agora,
    descartado_definitivo: false,
  }
  if (motivo) {
    patch.motivo_descarte = motivo
  }
  if (terreno.fase && terreno.fase !== 'Descartado') {
    patch.fase_anterior = terreno.fase
  }
  return pb
    .collection(COLLECTION_PROSPECCAO_ATIVA)
    .update<TerrenoProspeccaoAtiva>(terreno.id, patch)
}

export async function reativarTerrenoProspeccaoAtiva(
  terreno: TerrenoProspeccaoAtiva,
  faseDestino?: FaseProspeccaoAtiva,
): Promise<TerrenoProspeccaoAtiva> {
  const agora = new Date().toISOString()
  const faseParaVoltar: FaseProspeccaoAtiva =
    faseDestino ||
    (terreno.fase_anterior && terreno.fase_anterior !== 'Descartado'
      ? (terreno.fase_anterior as FaseProspeccaoAtiva)
      : 'Terreno Mapeado')

  const cicloAtual = Number(terreno.ciclo_reciclagem || 0) + 1
  const historicoAnterior = Array.isArray(terreno.historico_reciclagem)
    ? [...terreno.historico_reciclagem]
    : []

  historicoAnterior.push({
    ido_em: terreno.reciclado_em || terreno.descartado_em,
    voltou_em: agora,
    acao: 'reativar',
    origem: 'Prospecção Ativa',
    fase_destino: faseParaVoltar,
    motivo: terreno.motivo_descarte || '',
  })

  return pb.collection(COLLECTION_PROSPECCAO_ATIVA).update<TerrenoProspeccaoAtiva>(terreno.id, {
    fase: faseParaVoltar,
    reciclado: false,
    reciclado_em: '',
    descartado_definitivo: false,
    descartado_definitivo_em: '',
    passou_reciclagem: true,
    ciclo_reciclagem: cicloAtual,
    historico_reciclagem: historicoAnterior,
    recuperado_em: agora,
    recuperado_motivo: `Reativado da Reciclagem para "${faseParaVoltar}"`,
  })
}

export async function qualificarTerrenoProspeccaoAtiva(
  terreno: TerrenoProspeccaoAtiva,
): Promise<TerrenoProspeccaoAtiva> {
  const agora = new Date().toISOString()
  const cicloAtual = Number(terreno.ciclo_reciclagem || 0) + 1
  const historicoAnterior = Array.isArray(terreno.historico_reciclagem)
    ? [...terreno.historico_reciclagem]
    : []

  historicoAnterior.push({
    ido_em: terreno.reciclado_em || terreno.descartado_em,
    voltou_em: agora,
    acao: 'qualificar',
    origem: 'Prospecção Ativa',
    fase_destino: 'Qualificado',
    motivo: terreno.motivo_descarte || '',
  })

  const atualizado = await pb
    .collection(COLLECTION_PROSPECCAO_ATIVA)
    .update<TerrenoProspeccaoAtiva>(terreno.id, {
      fase: 'Qualificado',
      terreno_qualificado: 'Sim',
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

  if (atualizado.promovido_pipeline_id) {
    try {
      await pb.collection('terrenos').update(atualizado.promovido_pipeline_id, {
        fase: 'Qualificado',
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
        recuperado_motivo: 'Qualificado diretamente da Reciclagem (Origem: Prospecção Ativa)',
      })
    } catch (e) {
      console.warn('Falha ao atualizar terreno já vinculado no Pipeline:', e)
    }
  }

  return atualizado
}

export async function descartarDefinitivoProspeccaoAtiva(
  id: string,
): Promise<TerrenoProspeccaoAtiva> {
  const agora = new Date().toISOString()
  return pb.collection(COLLECTION_PROSPECCAO_ATIVA).update<TerrenoProspeccaoAtiva>(id, {
    reciclado: false,
    descartado_definitivo: true,
    descartado_definitivo_em: agora,
  })
}

export function observarTerrenosProspeccaoAtiva(onChange: () => void): () => void {
  let unsubscribeFn: (() => Promise<void>) | undefined
  let cancelled = false
  let retryTimeout: ReturnType<typeof setTimeout> | undefined

  const connect = (attempt = 0) => {
    if (cancelled) return
    pb.collection(COLLECTION_PROSPECCAO_ATIVA)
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
      pb.collection(COLLECTION_PROSPECCAO_ATIVA)
        .unsubscribe('*')
        .catch(() => {})
    }
  }
}

export interface ImportProspeccaoProgresso {
  total: number
  processados: number
  sucessos: number
  falhas: number
  atualTitulo?: string
}

export async function importarLoteProspeccaoAtiva(
  linhas: NovoTerrenoProspeccaoAtivaInput[],
  onProgresso?: (p: ImportProspeccaoProgresso) => void,
): Promise<{ sucessos: number; falhas: number; erros: string[] }> {
  let sucessos = 0
  let falhas = 0
  const erros: string[] = []

  const total = linhas.length

  for (let i = 0; i < total; i++) {
    const item = linhas[i]
    if (onProgresso) {
      onProgresso({
        total,
        processados: i,
        sucessos,
        falhas,
        atualTitulo: item.titulo,
      })
    }

    try {
      await criarTerrenoProspeccaoAtiva(item)
      sucessos++
    } catch (err: unknown) {
      falhas++
      const msg = err instanceof Error ? err.message : String(err)
      erros.push(`Erro no item "${item.titulo || `Linha ${i + 1}`}": ${msg}`)
    }
  }

  if (onProgresso) {
    onProgresso({
      total,
      processados: total,
      sucessos,
      falhas,
    })
  }

  return { sucessos, falhas, erros }
}
