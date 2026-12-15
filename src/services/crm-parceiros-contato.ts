import pb from '@/lib/pocketbase/client'
import { listarPaginado } from '@/lib/pocketbase/paginate'
import {
  type ParceiroCadastroItem,
  type NovoParceiroCadastroInput,
  type SemaforoContato,
  type CrmConfiguracoesAlerta,
  type ContagemTerrenosParceiro,
} from '@/types/parceiros-cadastro'

/**
 * Calcula em tempo real os dias desde a data_ultimo_contato e o semáforo correspondente:
 * - Verde: ≤ 7 dias
 * - Amarelo: 8–14 dias
 * - Vermelho: 15+ dias ou nunca contatado
 * NÃO armazena o contador no banco de dados.
 */
export function calcularDiasESemaforo(dataContatoStr?: string | null): {
  diasSemContato: number
  semaforo: SemaforoContato
  nuncaContatado: boolean
} {
  if (!dataContatoStr) {
    return {
      diasSemContato: 9999,
      semaforo: 'vermelho',
      nuncaContatado: true,
    }
  }

  try {
    const raw = dataContatoStr.split(' ')[0].split('T')[0]
    const partes = raw.split('-')
    if (partes.length !== 3) {
      return { diasSemContato: 9999, semaforo: 'vermelho', nuncaContatado: true }
    }
    const ano = parseInt(partes[0], 10)
    const mes = parseInt(partes[1], 10) - 1
    const dia = parseInt(partes[2], 10)

    const dataContato = new Date(ano, mes, dia)
    const agora = new Date()
    const hoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate())

    const diffMs = hoje.getTime() - dataContato.getTime()
    const dias = Math.floor(diffMs / (1000 * 60 * 60 * 24))
    const diasSemContato = dias >= 0 ? dias : 0

    let semaforo: SemaforoContato = 'vermelho'
    if (diasSemContato <= 7) {
      semaforo = 'verde'
    } else if (diasSemContato <= 14) {
      semaforo = 'amarelo'
    } else {
      semaforo = 'vermelho'
    }

    return {
      diasSemContato,
      semaforo,
      nuncaContatado: false,
    }
  } catch {
    return {
      diasSemContato: 9999,
      semaforo: 'vermelho',
      nuncaContatado: true,
    }
  }
}

/**
 * Normaliza telefone para apenas dígitos (mínimo 8 para comparação)
 */
export function normalizarTelefoneComparacao(tel?: string | null): string {
  if (!tel) return ''
  let digits = tel.replace(/\D/g, '')
  // Se começar com 55 (Brasil) e tiver 12 ou 13 dígitos, remove o 55 para comparar com o local
  if (digits.startsWith('55') && digits.length >= 12) {
    digits = digits.slice(2)
  }
  return digits
}

/**
 * Normaliza celular/telefone para busca ignorando formatação (espaços, traços, parênteses e prefixo +55).
 * Retorna os dígitos limpos sem prefixo 55.
 */
export function limparDigitosTelefone(tel?: string | null): string {
  return normalizarTelefoneComparacao(tel)
}

/**
 * Compara dois telefones ignorando formatação e prefixo 55.
 * Ex: '41 99999-9999' dá match com '+55 41 99999-9999' ou '41999999999'.
 * Suporta também números com ou sem o dígito 9 se o final bater (>= 8 dígitos).
 */
export function telefonesIguais(telA?: string | null, telB?: string | null): boolean {
  const a = limparDigitosTelefone(telA)
  const b = limparDigitosTelefone(telB)
  if (!a || !b) return false
  if (a.length < 8 || b.length < 8) return false
  if (a === b) return true
  // Se ambos tiverem DDD + número (ex 10 e 11 dígitos), conferir se o DDD bate e os últimos 8 dígitos batem
  if (a.length >= 10 && b.length >= 10) {
    const dddA = a.slice(0, 2)
    const dddB = b.slice(0, 2)
    const fimA = a.slice(-8)
    const fimB = b.slice(-8)
    if (dddA === dddB && fimA === fimB) return true
  }
  // Se um termina exatamente com o outro
  if (a.endsWith(b) || b.endsWith(a)) return true
  return false
}

/**
 * Busca parceiros na coleção 'parceiros' pelo telefone digitado.
 * Faz busca flexível na coleção usando os últimos 8 dígitos (ou filtro) e refina com telefonesIguais.
 */
export async function buscarParceirosPorTelefone(
  telefone: string,
): Promise<ParceiroCadastroItem[]> {
  const digitos = limparDigitosTelefone(telefone)
  if (!digitos || digitos.length < 8) return []

  const ultimos8 = digitos.slice(-8)
  try {
    // Busca registros que contenham os últimos 8 dígitos no telefone
    let records = await listarPaginado<ParceiroCadastroItem>('parceiros', {
      filter: `telefone ~ '${ultimos8}'`,
    })

    // Se não achou (ex.: formatação muito truncada ou gravada diferente), busca geral e filtra em memória
    if (records.length === 0) {
      const todos = await listarPaginado<ParceiroCadastroItem>('parceiros', {
        fields:
          'id,nome,empresa,municipio,email,telefone,nivel,status_do_contato,teve_resposta,data_ultimo_contato',
      })
      records = todos.filter((p) => telefonesIguais(p.telefone, telefone))
    } else {
      records = records.filter((p) => telefonesIguais(p.telefone, telefone))
    }

    return records
  } catch (err) {
    console.error('Erro ao buscar parceiro por telefone:', err)
    return []
  }
}

/**
 * Normaliza email
 */
export function normalizarEmailComparacao(email?: string | null): string {
  if (!email) return ''
  return email.trim().toLowerCase()
}

interface TerrenoPipelineItem {
  id: string
  corretor_nome?: string
  corretor_empresa?: string
  corretor_email?: string
  telefone?: string
  fase?: string
  [key: string]: unknown
}

interface TerrenoProspeccaoAtivaItem {
  id: string
  fase?: string
  telefone?: string
  email?: string
  nome_completo?: string
  parceiro_1_nome?: string
  parceiro_1_celular?: string
  parceiro_2_nome?: string
  parceiro_2_celular?: string
  [key: string]: unknown
}

/**
 * Calcula em tempo real a contagem de terrenos vinculados a cada parceiro,
 * dividida por origem:
 * - Pipeline principal: coleção `terrenos`
 * - Prospecção Ativa: coleção `terrenos_prospeccao_ativa` (parceiro_1 e parceiro_2; conta para ambos)
 *
 * Cruzamento: id do parceiro (se existir nos campos) ou telefone normalizado / e-mail normalizado.
 * SEM armazenar contadores no banco.
 */
export async function calcularContagemTerrenosPorParceiro(
  parceiros: ParceiroCadastroItem[],
): Promise<Map<string, ContagemTerrenosParceiro>> {
  const mapa = new Map<string, ContagemTerrenosParceiro>()
  for (const p of parceiros) {
    mapa.set(p.id, {
      pipeline: 0,
      prospeccaoAtiva: 0,
      total: 0,
      descartadosProspeccao: 0,
    })
  }

  if (parceiros.length === 0) return mapa

  // Índices em memória dos parceiros para lookup O(1) ou rápido
  // Telefone normalizado -> Lista de IDs de parceiros (caso haja telefones semelhantes)
  const parceirosPorTelefone = new Map<string, string[]>()
  // E-mail normalizado -> Lista de IDs de parceiros
  const parceirosPorEmail = new Map<string, string[]>()
  // ID direto
  const todosIds = new Set(parceiros.map((p) => p.id))

  for (const p of parceiros) {
    const telLimpo = limparDigitosTelefone(p.telefone)
    if (telLimpo && telLimpo.length >= 8) {
      const lista = parceirosPorTelefone.get(telLimpo) || []
      lista.push(p.id)
      parceirosPorTelefone.set(telLimpo, lista)
    }

    const emailNorm = normalizarEmailComparacao(p.email)
    if (
      emailNorm &&
      emailNorm.includes('@') &&
      !emailNorm.startsWith('ni@') &&
      !emailNorm.startsWith('ni.ni@')
    ) {
      const lista = parceirosPorEmail.get(emailNorm) || []
      lista.push(p.id)
      parceirosPorEmail.set(emailNorm, lista)
    }
  }

  // Função auxiliar para encontrar os IDs de parceiros que combinam com dados de contato
  const encontrarParceirosMatch = (
    possivelId?: string | null,
    telefone?: string | null,
    email?: string | null,
  ): Set<string> => {
    const matched = new Set<string>()

    // 1. Match direto por ID se o campo contiver um ID válido de parceiro
    if (possivelId && todosIds.has(possivelId)) {
      matched.add(possivelId)
    }

    // 2. Match por telefone normalizado
    const telLimpo = limparDigitosTelefone(telefone)
    if (telLimpo && telLimpo.length >= 8) {
      // Lookup exato primeiro
      const exatos = parceirosPorTelefone.get(telLimpo)
      if (exatos) {
        for (const id of exatos) matched.add(id)
      } else {
        // Comparação flexível via telefonesIguais
        for (const [telKey, ids] of parceirosPorTelefone.entries()) {
          if (telefonesIguais(telKey, telLimpo)) {
            for (const id of ids) matched.add(id)
          }
        }
      }
    }

    // 3. Match por e-mail normalizado
    const emailNorm = normalizarEmailComparacao(email)
    if (
      emailNorm &&
      emailNorm.includes('@') &&
      !emailNorm.startsWith('ni@') &&
      !emailNorm.startsWith('ni.ni@')
    ) {
      const porEmail = parceirosPorEmail.get(emailNorm)
      if (porEmail) {
        for (const id of porEmail) matched.add(id)
      }
    }

    return matched
  }

  // 1. Carregar terrenos do Pipeline e da Prospecção Ativa em paralelo
  try {
    const [terrenosPipeline, terrenosProspeccaoAtiva] = await Promise.all([
      listarPaginado<TerrenoPipelineItem>('terrenos', {
        fields: 'id,corretor_nome,corretor_empresa,corretor_email,telefone,fase',
      }),
      listarPaginado<TerrenoProspeccaoAtivaItem>('terrenos_prospeccao_ativa', {
        fields:
          'id,fase,telefone,email,nome_completo,parceiro_1_nome,parceiro_1_celular,parceiro_2_nome,parceiro_2_celular',
      }),
    ])

    // Agregação Pipeline: cada terreno do pipeline vinculado conta +1 para os parceiros correspondentes
    for (const t of terrenosPipeline) {
      // Cruzar por telefone ou email (ou campos diretos)
      const matches = encontrarParceirosMatch(null, t.telefone, t.corretor_email)
      for (const pId of matches) {
        const item = mapa.get(pId)
        if (item) {
          item.pipeline += 1
          item.total += 1
        }
      }
    }

    // Agregação Prospecção Ativa:
    // Considerar parceiro_1 e parceiro_2 (um terreno com 2 parceiros conta para ambos).
    // Se nenhum parceiro_1 / parceiro_2 estiver preenchido mas houver telefone/email no terreno,
    // cruzar também.
    for (const t of terrenosProspeccaoAtiva) {
      const isDescartado = (t.fase || '').trim() === 'Descartado'
      const parceirosDesteTerreno = new Set<string>()

      // Parceiro 1
      const matchesP1 = encontrarParceirosMatch(null, t.parceiro_1_celular, null)
      for (const id of matchesP1) parceirosDesteTerreno.add(id)

      // Parceiro 2
      const matchesP2 = encontrarParceirosMatch(null, t.parceiro_2_celular, null)
      for (const id of matchesP2) parceirosDesteTerreno.add(id)

      // Se nenhum foi encontrado nos campos parceiro_1 / parceiro_2,
      // checa os campos diretos de telefone/email do card de prospecção
      if (parceirosDesteTerreno.size === 0) {
        const matchesDireto = encontrarParceirosMatch(null, t.telefone, t.email)
        for (const id of matchesDireto) parceirosDesteTerreno.add(id)
      }

      for (const pId of parceirosDesteTerreno) {
        const item = mapa.get(pId)
        if (item) {
          item.prospeccaoAtiva += 1
          item.total += 1
          if (isDescartado) {
            item.descartadosProspeccao += 1
          }
        }
      }
    }
  } catch (err) {
    console.warn('Erro ao calcular contagem de terrenos por parceiro:', err)
  }

  return mapa
}

/**
 * Lista todos os parceiros cadastrados com cálculo em tempo real de dias sem contato
 * e contagem de terrenos vinculados dividida por origem (Pipeline e Prospecção Ativa).
 */
export async function listarParceirosCadastrados(): Promise<ParceiroCadastroItem[]> {
  try {
    const records = await listarPaginado<ParceiroCadastroItem>('parceiros', {
      sort: 'data_ultimo_contato', // Por padrão os mais antigos primeiro (ou vazios)
    })

    const parceirosComSemaforo = records.map((rec) => {
      const calc = calcularDiasESemaforo(rec.data_ultimo_contato)
      return {
        ...rec,
        diasSemContato: calc.diasSemContato,
        semaforo: calc.semaforo,
        nuncaContatado: calc.nuncaContatado,
      }
    })

    // Calcular contagens de terrenos em tempo real
    const contagens = await calcularContagemTerrenosPorParceiro(parceirosComSemaforo)

    return parceirosComSemaforo.map((p) => {
      const c = contagens.get(p.id) || {
        pipeline: 0,
        prospeccaoAtiva: 0,
        total: 0,
        descartadosProspeccao: 0,
      }
      return {
        ...p,
        contagemTerrenos: c,
      }
    })
  } catch (err) {
    console.error('Erro ao listar parceiros cadastrados:', err)
    return []
  }
}

/**
 * Registra contato com 1 clique ("Liguei hoje"):
 * Grava data_ultimo_contato = hoje (zera contador e semáforo),
 * opcionalmente atualiza anotação e teve_resposta = 'Sim'
 */
export async function registrarContatoHoje(
  id: string,
  opcoes?: {
    anotacao?: string
    teve_resposta?: 'Sim' | 'Não'
  },
): Promise<ParceiroCadastroItem> {
  const agora = new Date()
  const hojeStr = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}-${String(agora.getDate()).padStart(2, '0')}`

  const payload: Record<string, unknown> = {
    data_ultimo_contato: hojeStr,
  }

  if (opcoes?.teve_resposta) {
    payload.teve_resposta = opcoes.teve_resposta
  }
  if (opcoes?.anotacao !== undefined) {
    payload.anotacao_ultimo_contato = opcoes.anotacao
  }

  const rec = await pb.collection('parceiros').update<ParceiroCadastroItem>(id, payload)
  const calc = calcularDiasESemaforo(rec.data_ultimo_contato)
  return {
    ...rec,
    diasSemContato: calc.diasSemContato,
    semaforo: calc.semaforo,
    nuncaContatado: calc.nuncaContatado,
  }
}

/**
 * Registra contato com data manual
 */
export async function registrarContatoManual(
  id: string,
  dados: {
    data_ultimo_contato: string
    anotacao?: string
    teve_resposta?: 'Sim' | 'Não'
    status_do_contato?: string
  },
): Promise<ParceiroCadastroItem> {
  const payload: Record<string, unknown> = {
    data_ultimo_contato: dados.data_ultimo_contato,
  }

  if (dados.anotacao !== undefined) {
    payload.anotacao_ultimo_contato = dados.anotacao
  }
  if (dados.teve_resposta) {
    payload.teve_resposta = dados.teve_resposta
  }
  if (dados.status_do_contato) {
    payload.status_do_contato = dados.status_do_contato
  }

  const rec = await pb.collection('parceiros').update<ParceiroCadastroItem>(id, payload)
  const calc = calcularDiasESemaforo(rec.data_ultimo_contato)
  return {
    ...rec,
    diasSemContato: calc.diasSemContato,
    semaforo: calc.semaforo,
    nuncaContatado: calc.nuncaContatado,
  }
}

/**
 * Cria ou atualiza corretor com deduplicação por telefone ou e-mail
 */
export async function salvarCorretorDeduplicado(
  input: NovoParceiroCadastroInput,
  parceirosExistentes?: ParceiroCadastroItem[],
): Promise<{ record: ParceiroCadastroItem; novo: boolean }> {
  const telInput = normalizarTelefoneComparacao(input.telefone)
  const emailInput = normalizarEmailComparacao(input.email)

  let base = parceirosExistentes
  if (!base) {
    base = await listarParceirosCadastrados()
  }

  // Procurar duplicata por telefone (≥ 8 dígitos) ou e-mail
  let match = base.find((p) => {
    const telExistente = normalizarTelefoneComparacao(p.telefone)
    if (telInput && telExistente && telInput.length >= 8 && telExistente.length >= 8) {
      if (
        telInput === telExistente ||
        telInput.endsWith(telExistente) ||
        telExistente.endsWith(telInput)
      ) {
        return true
      }
    }
    const emailExistente = normalizarEmailComparacao(p.email)
    if (
      emailInput &&
      emailExistente &&
      emailInput.includes('@') &&
      emailExistente.includes('@') &&
      !emailInput.startsWith('ni@') &&
      !emailInput.startsWith('ni.ni@')
    ) {
      if (emailInput === emailExistente) return true
    }
    return false
  })

  if (match) {
    // Mesclar dados: manter o mais completo
    const updatePayload: Record<string, unknown> = {}

    // Se o nome atual do match for uma data ou "Corretor sem nome", e o input trouxer um nome melhor, atualiza
    const matchNomeEhData =
      /^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(match.nome || '') ||
      (match.nome || '').startsWith('Corretor sem nome')
    const inputNomeValido =
      input.nome &&
      !/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(input.nome) &&
      !input.nome.startsWith('Corretor sem nome')

    if (
      inputNomeValido &&
      (matchNomeEhData || input.nome.trim().length > (match.nome || '').trim().length)
    ) {
      updatePayload.nome = input.nome.trim()
    } else if (
      input.nome &&
      input.nome.trim().length > (match.nome || '').trim().length &&
      !matchNomeEhData
    ) {
      updatePayload.nome = input.nome.trim()
    }
    if (
      input.empresa &&
      (!match.empresa ||
        match.empresa === 'Autônomo' ||
        input.empresa.length > match.empresa.length)
    ) {
      updatePayload.empresa = input.empresa.trim()
    }
    if (input.municipio && !match.municipio) {
      updatePayload.municipio = input.municipio.trim()
    }
    if (input.email && !match.email) {
      updatePayload.email = input.email.trim()
    }
    if (input.nivel && !match.nivel) {
      updatePayload.nivel = input.nivel
    }
    if (input.status_do_contato) {
      updatePayload.status_do_contato = input.status_do_contato
    }
    if (input.teve_resposta) {
      updatePayload.teve_resposta = input.teve_resposta
    }
    if (input.data_ultimo_contato) {
      // Se a nova data for mais recente, atualiza
      if (!match.data_ultimo_contato || input.data_ultimo_contato > match.data_ultimo_contato) {
        updatePayload.data_ultimo_contato = input.data_ultimo_contato
      }
    }
    if (input.anotacao_ultimo_contato) {
      updatePayload.anotacao_ultimo_contato = input.anotacao_ultimo_contato
    }
    if (
      input.quantidade_terrenos !== undefined &&
      (input.quantidade_terrenos || 0) > (match.quantidade_terrenos || 0)
    ) {
      updatePayload.quantidade_terrenos = input.quantidade_terrenos
    }

    if (Object.keys(updatePayload).length > 0) {
      const updated = await pb
        .collection('parceiros')
        .update<ParceiroCadastroItem>(match.id, updatePayload)
      const calc = calcularDiasESemaforo(updated.data_ultimo_contato)
      return {
        record: {
          ...updated,
          diasSemContato: calc.diasSemContato,
          semaforo: calc.semaforo,
          nuncaContatado: calc.nuncaContatado,
        },
        novo: false,
      }
    }

    return { record: match, novo: false }
  }

  // Criação novo corretor
  const payload: Record<string, unknown> = {
    nome: input.nome.trim(),
    empresa: (input.empresa || '').trim(),
    municipio: (input.municipio || '').trim(),
    email: (input.email || '').trim(),
    telefone: (input.telefone || '').trim(),
    nivel: input.nivel || '2',
    status_do_contato: input.status_do_contato || 'Ativo',
    teve_resposta: input.teve_resposta || 'Não',
    data_ultimo_contato: input.data_ultimo_contato || '',
    anotacao_ultimo_contato: input.anotacao_ultimo_contato || '',
    quantidade_terrenos: input.quantidade_terrenos || 0,
  }

  const created = await pb.collection('parceiros').create<ParceiroCadastroItem>(payload)
  const calc = calcularDiasESemaforo(created.data_ultimo_contato)
  return {
    record: {
      ...created,
      diasSemContato: calc.diasSemContato,
      semaforo: calc.semaforo,
      nuncaContatado: calc.nuncaContatado,
    },
    novo: true,
  }
}

/**
 * Exclui parceiro cadastrado
 */
export async function excluirParceiroCadastrado(id: string): Promise<boolean> {
  await pb.collection('parceiros').delete(id)
  return true
}

/**
 * Obter configurações do alerta diário de inatividade
 */
export async function obterConfiguracoesAlerta(): Promise<CrmConfiguracoesAlerta> {
  try {
    const rec = await pb
      .collection('crm_configuracoes_alerta')
      .getFirstListItem<CrmConfiguracoesAlerta>('chave = "alerta_inatividade_7dias"')
    let dests = rec.destinatarios
    if (!Array.isArray(dests) || dests.length === 0) {
      dests = ['novosnegociosblendi@gmail.com']
    }
    return {
      ...rec,
      destinatarios: dests,
    }
  } catch {
    // Se não existir, retorna padrão
    return {
      id: '',
      chave: 'alerta_inatividade_7dias',
      destinatarios: ['novosnegociosblendi@gmail.com'],
      ultimo_envio_status: 'pendente',
      ultimo_envio_total: 0,
      created: '',
      updated: '',
    }
  }
}

/**
 * Salva a lista de destinatários do alerta (exclusivo para administradores)
 */
export async function salvarDestinatariosAlerta(
  destinatarios: string[],
): Promise<CrmConfiguracoesAlerta> {
  // Deduplicar e validar formato de e-mail
  const uniqueEmails = Array.from(
    new Set(
      destinatarios
        .map((d) => d.trim().toLowerCase())
        .filter((d) => d && d.includes('@') && d.includes('.')),
    ),
  )

  if (uniqueEmails.length === 0) {
    uniqueEmails.push('novosnegociosblendi@gmail.com')
  }

  try {
    const existing = await pb
      .collection('crm_configuracoes_alerta')
      .getFirstListItem<CrmConfiguracoesAlerta>('chave = "alerta_inatividade_7dias"')

    const updated = await pb
      .collection('crm_configuracoes_alerta')
      .update<CrmConfiguracoesAlerta>(existing.id, {
        destinatarios: uniqueEmails,
      })
    return updated
  } catch {
    const created = await pb.collection('crm_configuracoes_alerta').create<CrmConfiguracoesAlerta>({
      chave: 'alerta_inatividade_7dias',
      destinatarios: uniqueEmails,
      ultimo_envio_status: 'pendente',
      ultimo_envio_total: 0,
    })
    return created
  }
}

/**
 * Disparar teste manual de envio de alerta
 */
export async function dispararAlertaManual(forcar = true): Promise<{
  success: boolean
  enviado: boolean
  total_vencidos?: number
  destinatarios?: string[]
  mensagem: string
}> {
  const res = await pb.send<{
    success: boolean
    enviado: boolean
    total_vencidos?: number
    destinatarios?: string[]
    mensagem: string
  }>('/backend/v1/crm/alerta/disparar', {
    method: 'POST',
    body: { forcar },
  })
  return res
}
