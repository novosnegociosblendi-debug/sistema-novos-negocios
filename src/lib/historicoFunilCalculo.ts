import type { HistoricoFase, Terreno } from '@/types/terreno'

export type ColunaFunilHistorico =
  | 'recebidos'
  | 'qualificados'
  | 'estudo'
  | 'proposta'
  | 'contrato'
  | 'descartados'

export const MESES_OPCOES_HISTORICO = [
  { value: '01', label: 'Janeiro' },
  { value: '02', label: 'Fevereiro' },
  { value: '03', label: 'Março' },
  { value: '04', label: 'Abril' },
  { value: '05', label: 'Maio' },
  { value: '06', label: 'Junho' },
  { value: '07', label: 'Julho' },
  { value: '08', label: 'Agosto' },
  { value: '09', label: 'Setembro' },
  { value: '10', label: 'Outubro' },
  { value: '11', label: 'Novembro' },
  { value: '12', label: 'Dezembro' },
] as const

/**
 * Normaliza uma string de fase para comparação case-insensitive sem diacríticos.
 */
function normalizarTextoFase(texto: string | null | undefined): string {
  return (texto || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

/**
 * Mapeia o valor de `fase_nova` de um registro em `historico_fases`
 * para a respectiva coluna da tabela do Histórico do Funil:
 *
 * - 1. Recebidos: 'Recebimento'
 * - 2. Qualificados: 'Qualificação', 'Pré-Qualificação'
 * - 3. Estudo: 'Estudo de Implantação', 'Estudo de Massa'
 * - 4. Proposta: 'Proposta'
 * - 5. Contrato/Fechado: 'Contrato', 'Negócio Fechado'
 * - Descartados: qualquer fase que inicie ou contenha 'Descarte'
 */
export function mapearColunaHistoricoFunil(
  faseNovaRaw: string | null | undefined,
): ColunaFunilHistorico | null {
  if (!faseNovaRaw) return null
  const norm = normalizarTextoFase(faseNovaRaw)
  if (!norm) return null

  // 1. Descarte (tem precedência: Descarte – Proposta, Descarte Qualificação, etc.)
  if (norm.startsWith('descarte') || norm === 'descarte' || norm.includes('descarte')) {
    return 'descartados'
  }

  // 2. Contrato / Fechado
  if (
    norm.includes('negocio fechado') ||
    norm.includes('fechado') ||
    norm.includes('contrato') ||
    norm.includes('5. contrato')
  ) {
    return 'contrato'
  }

  // 3. Proposta
  if (norm.includes('proposta') || norm.includes('4. proposta')) {
    return 'proposta'
  }

  // 4. Estudo (Implantação ou Massa)
  if (
    norm.includes('estudo') ||
    norm.includes('implantacao') ||
    norm.includes('massa') ||
    norm.includes('3. estudo')
  ) {
    return 'estudo'
  }

  // 5. Qualificação / Pré-Qualificação
  if (
    norm.includes('qualificacao') ||
    norm.includes('pre-qualificacao') ||
    norm.includes('pre qualificacao') ||
    norm.includes('2. qualificados')
  ) {
    return 'qualificados'
  }

  // 6. Recebimento
  if (
    norm.includes('recebimento') ||
    norm.includes('triagem') ||
    norm.includes('inbox') ||
    norm.includes('lead') ||
    norm.includes('1. recebidos')
  ) {
    return 'recebidos'
  }

  return null
}

export interface MetricasMesHistoricoFunil {
  chave: string // '01'..'12'
  label: string // 'Janeiro/2026'
  criadosTotal: number
  recebidos: number
  qualificados: number
  estudo: number
  proposta: number
  contrato: number
  descartados: number
  taxaConv: string
}

export interface CalcularHistoricoFunilParams {
  anoRef: string
  terrenos: Terreno[]
  historicoFases: HistoricoFase[]
}

/**
 * Calcula a movimentação mensal do funil para o ano selecionado:
 * - Coluna 'Criados': conta data de criação em `terrenos` (campo `created`) naquele mês/ano.
 * - Colunas de fases: contagem de transições em `historico_fases` cuja `fase_nova`
 *   corresponde à fase, pelo `created` da transição naquele mês/ano.
 */
export function calcularHistoricoFunilMensal({
  anoRef,
  terrenos,
  historicoFases,
}: CalcularHistoricoFunilParams): MetricasMesHistoricoFunil[] {
  // Inicializa mapa para os 12 meses
  const mapaMeses: Record<
    string,
    {
      criadosTotal: number
      recebidos: number
      qualificados: number
      estudo: number
      proposta: number
      contrato: number
      descartados: number
    }
  > = {}

  MESES_OPCOES_HISTORICO.forEach((m) => {
    mapaMeses[m.value] = {
      criadosTotal: 0,
      recebidos: 0,
      qualificados: 0,
      estudo: 0,
      proposta: 0,
      contrato: 0,
      descartados: 0,
    }
  })

  // 1. Contagem de Criados: data de criação do terreno na coleção `terrenos`
  terrenos.forEach((t) => {
    if (!t.created) return
    const d = new Date(t.created)
    if (isNaN(d.getTime())) return
    const tAno = d.getFullYear().toString()
    if (tAno !== anoRef) return

    const tMes = (d.getMonth() + 1).toString().padStart(2, '0')
    if (mapaMeses[tMes]) {
      mapaMeses[tMes].criadosTotal += 1
    }
  })

  // 2. Contagem de Movimentações (transições): registros em `historico_fases`
  historicoFases.forEach((h) => {
    if (!h.created) return
    const d = new Date(h.created)
    if (isNaN(d.getTime())) return
    const hAno = d.getFullYear().toString()
    if (hAno !== anoRef) return

    const hMes = (d.getMonth() + 1).toString().padStart(2, '0')
    const bucketMes = mapaMeses[hMes]
    if (!bucketMes) return

    const coluna = mapearColunaHistoricoFunil(h.fase_nova)
    if (!coluna) return

    bucketMes[coluna] += 1
  })

  // Monta as linhas finais
  const linhas = MESES_OPCOES_HISTORICO.map((m) => {
    const dados = mapaMeses[m.value]
    const taxaConv =
      dados.recebidos > 0 ? ((dados.contrato / dados.recebidos) * 100).toFixed(1) : '0'

    return {
      chave: m.value,
      label: `${m.label}/${anoRef}`,
      ...dados,
      taxaConv,
    }
  })

  // Filtra meses com alguma movimentação ou criação.
  // Se nenhum mês tiver dados, retorna os 12 meses zerados (para o usuário ver a tabela do ano).
  const temAlgumDado = linhas.some(
    (l) =>
      l.criadosTotal > 0 ||
      l.recebidos > 0 ||
      l.qualificados > 0 ||
      l.estudo > 0 ||
      l.proposta > 0 ||
      l.contrato > 0 ||
      l.descartados > 0,
  )

  if (!temAlgumDado) {
    return linhas
  }

  // Mantém meses que tiveram qualquer criação ou movimentação
  const mesesComAtividade = linhas.filter(
    (l) =>
      l.criadosTotal > 0 ||
      l.recebidos > 0 ||
      l.qualificados > 0 ||
      l.estudo > 0 ||
      l.proposta > 0 ||
      l.contrato > 0 ||
      l.descartados > 0,
  )

  return mesesComAtividade.length > 0 ? mesesComAtividade : linhas
}
