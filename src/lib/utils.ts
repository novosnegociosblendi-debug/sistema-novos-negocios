/* General utility functions (exposes cn) */
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/**
 * Merges multiple class names into a single string
 * @param inputs - Array of class names
 * @returns Merged class names
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Formata valores numéricos no padrão monetário brasileiro (BRL).
 * Exemplo: 2500000 -> "R$ 2.500.000,00" ou sem centavos se especificado.
 */
export function formatCurrencyBRL(
  val: number | string | null | undefined,
  options?: { hideCentsIfZero?: boolean; showCents?: boolean },
): string {
  if (val === null || val === undefined || val === '') return 'R$ 0,00'
  const num = typeof val === 'number' ? val : Number(val)
  if (isNaN(num)) return 'R$ 0,00'

  const hasDecimals = num % 1 !== 0
  const showCents = options?.showCents ?? (options?.hideCentsIfZero ? hasDecimals : true)

  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: showCents ? 2 : 0,
    maximumFractionDigits: showCents ? 2 : 0,
  }).format(num)
}

/**
 * Converte qualquer valor monetário ou numérico brasileiro/internacional para number.
 * Trata:
 * - "R$ 2.500.000,00" -> 2500000
 * - "2.500.000,00" -> 2500000
 * - "R$ 2500000.00" -> 2500000
 * - "R$ 200,00" -> 200
 * - "-" ou "--" ou " - " -> 0
 * - "" ou undefined/null -> 0 (ou default especificado)
 */
export function parseBRLNumber(val: unknown, fallback: number = 0): number {
  if (val === undefined || val === null || val === '') return fallback
  if (typeof val === 'number') {
    return isNaN(val) ? fallback : val
  }
  const str = String(val).trim()
  if (!str) return fallback

  // Tratar traço ou hífen isolado (ex: "-", "–", "—", "- ")
  if (/^[-–—\s]+$/.test(str)) {
    return 0
  }

  // Remove R$, espaços normais e não quebráveis, símbolos de m2 e %
  const cleaned = str
    .replace(/R\$/gi, '')
    .replace(/[\u00A0\u1680\u180e\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\s]/g, '')
    .replace(/m²/gi, '')
    .replace(/%/g, '')
    .trim()

  if (!cleaned || /^[-–—]+$/.test(cleaned)) return 0

  // Caso padrão simples: apenas dígitos com ponto ou sem (ex: "150000", "150000.50")
  if (/^-?\d+(\.\d+)?$/.test(cleaned)) {
    const n = parseFloat(cleaned)
    return isNaN(n) ? fallback : n
  }

  // Se contiver tanto ponto quanto vírgula (ex: "2.500.000,00" ou "2,500,000.00")
  if (cleaned.includes('.') && cleaned.includes(',')) {
    const lastDot = cleaned.lastIndexOf('.')
    const lastComma = cleaned.lastIndexOf(',')

    if (lastComma > lastDot) {
      // Padrão brasileiro: "2.500.000,00"
      const normalized = cleaned.replace(/\./g, '').replace(',', '.')
      const n = parseFloat(normalized)
      return isNaN(n) ? fallback : n
    } else {
      // Padrão americano: "2,500,000.00"
      const normalized = cleaned.replace(/,/g, '')
      const n = parseFloat(normalized)
      return isNaN(n) ? fallback : n
    }
  }

  // Se contiver apenas vírgula (ex: "2500000,50" ou "200,00")
  if (cleaned.includes(',')) {
    const normalized = cleaned.replace(',', '.')
    const n = parseFloat(normalized)
    return isNaN(n) ? fallback : n
  }

  // Se contiver múltiplos pontos de milhar sem vírgula (ex: "2.500.000")
  if (/^-?\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    const normalized = cleaned.replace(/\./g, '')
    const n = parseFloat(normalized)
    return isNaN(n) ? fallback : n
  }

  const n = parseFloat(cleaned)
  return isNaN(n) ? fallback : n
}

/**
 * Helper central de formatação de datas no formato brasileiro DD/MM/AAAA.
 * Trata:
 * - "YYYY-MM-DD" ou "YYYY-MM-DDTHH:mm:ss" ou "YYYY-MM-DD HH:mm:ss" (padrão ISO do PocketBase)
 * - Strings já em "DD/MM/AAAA"
 * - Objetos Date
 * - Timestamps em milissegundos ou segundos
 * - Valores nulos, vazios ou indefinidos (retorna fallback, por padrão "—")
 *
 * Exemplo:
 * - "2026-09-20" -> "20/09/2026"
 * - "2026-09-20T14:30:00.000Z" -> "20/09/2026"
 */
export function formatarDataBR(val: unknown, fallback: string = '—'): string {
  if (val === null || val === undefined || val === '') return fallback

  // Se já for Date
  if (val instanceof Date) {
    if (isNaN(val.getTime())) return fallback
    const d = String(val.getDate()).padStart(2, '0')
    const m = String(val.getMonth() + 1).padStart(2, '0')
    const a = val.getFullYear()
    return `${d}/${m}/${a}`
  }

  // Se for número (timestamp)
  if (typeof val === 'number') {
    if (isNaN(val) || val <= 0) return fallback
    // Se for timestamp em segundos (10 dígitos), converte para ms
    const ms = val < 10000000000 ? val * 1000 : val
    const date = new Date(ms)
    if (isNaN(date.getTime())) return fallback
    const d = String(date.getDate()).padStart(2, '0')
    const m = String(date.getMonth() + 1).padStart(2, '0')
    const a = date.getFullYear()
    return `${d}/${m}/${a}`
  }

  const str = String(val).trim()
  if (!str) return fallback

  // Se já for DD/MM/AAAA
  const matchBrCompleto = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/)
  if (matchBrCompleto) {
    const d = matchBrCompleto[1].padStart(2, '0')
    const m = matchBrCompleto[2].padStart(2, '0')
    const a = matchBrCompleto[3]
    return `${d}/${m}/${a}`
  }

  // Se for ISO YYYY-MM-DD (com ou sem hora/T/espaço)
  const isoMatch = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (isoMatch) {
    const a = isoMatch[1]
    const m = isoMatch[2].padStart(2, '0')
    const d = isoMatch[3].padStart(2, '0')
    return `${d}/${m}/${a}`
  }

  // Se for D/M/AA com 2 dígitos de ano (ex: "8/11/26")
  const slashMatch = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2})$/)
  if (slashMatch) {
    const d = slashMatch[1].padStart(2, '0')
    const m = slashMatch[2].padStart(2, '0')
    let aNum = parseInt(slashMatch[3], 10)
    aNum = aNum < 70 ? 2000 + aNum : 1900 + aNum
    return `${d}/${m}/${aNum}`
  }

  // Tenta parse genérico por Date
  try {
    const parsed = new Date(str)
    if (!isNaN(parsed.getTime())) {
      const d = String(parsed.getDate()).padStart(2, '0')
      const m = String(parsed.getMonth() + 1).padStart(2, '0')
      const a = parsed.getFullYear()
      return `${d}/${m}/${a}`
    }
  } catch {
    /* ignore */
  }

  return fallback
}

/**
 * Converte data em formato brasileiro "DD/MM/AAAA" ou "D/M/AA" para ISO "YYYY-MM-DD".
 * Se já for ISO "YYYY-MM-DD", retorna normalizado.
 * Se inválido, retorna string vazia.
 */
export function converterBRparaISO(val?: string | null): string {
  if (!val) return ''
  const str = val.trim()
  if (!str) return ''

  // Já é ISO YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.slice(0, 10)
  }

  // Formato DD/MM/AAAA ou D/M/AA (brasileiro)
  const slashMatch = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})/)
  if (slashMatch) {
    const dia = slashMatch[1].padStart(2, '0')
    const mes = slashMatch[2].padStart(2, '0')
    let ano = parseInt(slashMatch[3], 10)
    if (ano < 100) {
      ano = ano < 70 ? 2000 + ano : 1900 + ano
    }
    return `${ano}-${mes}-${dia}`
  }

  return ''
}

/**
 * Retorna a data de hoje no formato brasileiro DD/MM/AAAA
 */
export function obterHojeBR(): string {
  const agora = new Date()
  const d = String(agora.getDate()).padStart(2, '0')
  const m = String(agora.getMonth() + 1).padStart(2, '0')
  const a = agora.getFullYear()
  return `${d}/${m}/${a}`
}
