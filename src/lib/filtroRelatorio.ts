/**
 * Filtro único da aba Relatórios (Pipeline & Painel Gerencial).
 * É escolhido no "Funil de terrenos" e vale para todas as seções da aba.
 *
 * - cidade: cidade do Pipeline / município da Prospecção Ativa / cidade da Prospecção Web
 * - corretor: corretor do Pipeline / parceiros e contato da Prospecção Ativa
 *   (a Prospecção Web não tem corretor: com corretor filtrado, ela fica de fora)
 * - anos/meses: período pela data de CADASTRO (lista vazia = sem restrição)
 * - etapas: etapas visíveis no Funil de terrenos (não filtra as outras seções)
 * - origem: origem do lead (Prospecção Ativa, Prospecção Web, Reativo — terreno sem origem
 *   preenchida conta como Reativo) ou terrenos que
 *   passaram pela Reciclagem. Nas seções da Prospecção Ativa e da Prospecção Web, a
 *   seção só aparece com a própria origem (ou "Reciclagem", para os itens reciclados).
 */
import type { Terreno } from '@/types/terreno'
import type { TerrenoProspeccaoAtiva } from '@/types/prospeccao-ativa'
import type { TerrenoProspectado } from '@/services/prospeccao'
import { dataCadastroDoTerreno, type EtapaFunilHorizontalKey } from '@/lib/pipelineRelatorio'

export const ORIGENS_FILTRO = [
  'Prospecção Ativa',
  'Prospecção Web',
  'Reativo',
  'Reciclagem',
] as const
export type OrigemFiltro = 'all' | (typeof ORIGENS_FILTRO)[number]

export interface FiltroRelatorio {
  cidade: string
  corretor: string
  anos: string[]
  meses: string[]
  etapas: EtapaFunilHorizontalKey[]
  origem: OrigemFiltro
}

export const FILTRO_RELATORIO_VAZIO: FiltroRelatorio = {
  cidade: 'all',
  corretor: '',
  anos: [],
  meses: [],
  etapas: [],
  origem: 'all',
}

export function temFiltroRelatorio(f: FiltroRelatorio): boolean {
  return (
    f.cidade !== 'all' ||
    f.corretor.trim() !== '' ||
    f.anos.length > 0 ||
    f.meses.length > 0 ||
    f.etapas.length > 0 ||
    (f.origem ?? 'all') !== 'all'
  )
}

const norm = (s?: string | null) => (s || '').trim().toLowerCase()

function bateCidade(cidade: string | null | undefined, f: FiltroRelatorio): boolean {
  return f.cidade === 'all' || norm(cidade) === norm(f.cidade)
}

function bateCorretor(nomes: Array<string | null | undefined>, f: FiltroRelatorio): boolean {
  const termo = norm(f.corretor)
  if (!termo) return true
  return nomes.some((n) => norm(n).includes(termo))
}

const semAcento = (s?: string | null) =>
  norm(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

interface ComReciclagem {
  passou_reciclagem?: boolean
  reciclado?: boolean
  ciclo_reciclagem?: number
}
const passouReciclagem = (t: ComReciclagem) =>
  Boolean(t.passou_reciclagem || t.reciclado || (t.ciclo_reciclagem ?? 0) > 0)

/** Origem do lead de um terreno do Pipeline (Reciclagem = passou pela reciclagem) */
export function bateOrigem(t: Terreno, f: FiltroRelatorio): boolean {
  const alvo = f.origem ?? 'all'
  if (alvo === 'all') return true
  if (alvo === 'Reciclagem') return passouReciclagem(t)
  const o = semAcento(t.origem_lead)
  if (alvo === 'Prospecção Web') return o.includes('web')
  if (alvo === 'Prospecção Ativa') return o.includes('prospeccao ativa') && !o.includes('web')
  // Reativo: cadastrado à mão. Sem origem preenchida também conta como Reativo
  // (até alguém marcar outra origem no card). Inclui os nomes antigos da importação.
  return o === '' || o === 'reativo' || o === 'planilha report' || o === 'relatorio skipe'
}

/** Período por ano/mês da data de cadastro (mesma regra do Funil de terrenos) */
export function batePeriodo(data: string | null | undefined, f: FiltroRelatorio): boolean {
  if (f.anos.length === 0 && f.meses.length === 0) return true
  if (!data) return false
  const d = new Date(data)
  if (Number.isNaN(d.getTime())) return false
  const ano = d.getFullYear().toString()
  const mes = (d.getMonth() + 1).toString().padStart(2, '0')
  if (f.anos.length > 0 && !f.anos.includes(ano)) return false
  if (f.meses.length > 0 && !f.meses.includes(mes)) return false
  return true
}

/** Pipeline: cidade, corretor (nome ou empresa) e período de cadastro */
export function terrenoPassaFiltro(t: Terreno, f: FiltroRelatorio, comPeriodo = true): boolean {
  return (
    bateCidade(t.cidade, f) &&
    bateCorretor([t.corretor_nome, t.corretor_empresa], f) &&
    bateOrigem(t, f) &&
    (!comPeriodo || batePeriodo(dataCadastroDoTerreno(t), f))
  )
}

export function filtrarTerrenosRelatorio(terrenos: Terreno[], f: FiltroRelatorio): Terreno[] {
  return temFiltroRelatorio(f) ? terrenos.filter((t) => terrenoPassaFiltro(t, f)) : terrenos
}

/** Prospecção Ativa: município, parceiros/contato e período de cadastro (created) */
export function prospeccaoAtivaPassaFiltro(t: TerrenoProspeccaoAtiva, f: FiltroRelatorio): boolean {
  return (
    bateCidade(t.municipio, f) &&
    bateCorretor([t.parceiro_1_nome, t.parceiro_2_nome, t.nome_completo, t.empresa], f) &&
    origemDaSecao('Prospecção Ativa', t, f) &&
    batePeriodo(t.created, f)
  )
}

/** Prospecção Web: cidade e período de captura/cadastro (sem corretor) */
export function prospeccaoWebPassaFiltro(t: TerrenoProspectado, f: FiltroRelatorio): boolean {
  return (
    bateCidade(t.cidade, f) &&
    origemDaSecao('Prospecção Web', t, f) &&
    batePeriodo(t.data_captura || t.created, f)
  )
}

/** Seções da Prospecção Ativa/Web: só a própria origem, ou "Reciclagem" para itens reciclados */
function origemDaSecao(
  secao: 'Prospecção Ativa' | 'Prospecção Web',
  t: ComReciclagem,
  f: FiltroRelatorio,
): boolean {
  const alvo = f.origem ?? 'all'
  if (alvo === 'all' || alvo === secao) return true
  if (alvo === 'Reciclagem') return passouReciclagem(t)
  return false
}
