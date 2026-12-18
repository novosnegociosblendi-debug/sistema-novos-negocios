import { describe, expect, it } from 'vitest'
import {
  FILTRO_RELATORIO_VAZIO,
  filtrarTerrenosRelatorio,
  prospeccaoAtivaPassaFiltro,
  prospeccaoWebPassaFiltro,
  temFiltroRelatorio,
  terrenoPassaFiltro,
  type FiltroRelatorio,
} from './filtroRelatorio'
import type { Terreno } from '@/types/terreno'
import type { TerrenoProspeccaoAtiva } from '@/types/prospeccao-ativa'
import type { TerrenoProspectado } from '@/services/prospeccao'

const t = (p: Partial<Terreno>) =>
  ({
    id: 'x',
    cidade: 'Londrina',
    corretor_nome: 'Ana Paula',
    corretor_empresa: 'Clarim Imóveis',
    created: '2025-03-10 12:00:00.000Z',
    data_cadastro: '',
    ...p,
  }) as Terreno

describe('filtro único da aba Relatórios', () => {
  it('sem filtro, nada é removido', () => {
    expect(temFiltroRelatorio(FILTRO_RELATORIO_VAZIO)).toBe(false)
    const lista = [t({}), t({ cidade: 'Maringá' })]
    expect(filtrarTerrenosRelatorio(lista, FILTRO_RELATORIO_VAZIO)).toBe(lista)
  })

  it('Pipeline: cidade, corretor (nome ou empresa) e período de cadastro', () => {
    const f = {
      ...FILTRO_RELATORIO_VAZIO,
      cidade: 'londrina',
      corretor: 'clarim',
      anos: ['2025'],
      meses: ['03'],
    }
    expect(terrenoPassaFiltro(t({}), f)).toBe(true)
    expect(terrenoPassaFiltro(t({ cidade: 'Maringá' }), f)).toBe(false)
    expect(terrenoPassaFiltro(t({ corretor_empresa: 'Outra', corretor_nome: 'Bia' }), f)).toBe(
      false,
    )
    expect(terrenoPassaFiltro(t({ created: '2026-03-10 12:00:00.000Z' }), f)).toBe(false)
    // data_cadastro tem prioridade sobre created
    expect(terrenoPassaFiltro(t({ data_cadastro: '2024-03-01 12:00:00.000Z' }), f)).toBe(false)
    // comparativo ignora período
    expect(terrenoPassaFiltro(t({ created: '2026-08-10 12:00:00.000Z' }), f, false)).toBe(true)
  })

  it('Prospecção Ativa: município, parceiros/contato e created', () => {
    const f = { ...FILTRO_RELATORIO_VAZIO, cidade: 'Maringá', corretor: 'fulano' }
    const pa = {
      municipio: 'Maringá',
      parceiro_2_nome: 'Fulano de Tal',
      created: '2025-01-01 10:00:00.000Z',
    } as TerrenoProspeccaoAtiva
    expect(prospeccaoAtivaPassaFiltro(pa, f)).toBe(true)
    expect(prospeccaoAtivaPassaFiltro({ ...pa, parceiro_2_nome: 'Outro' }, f)).toBe(false)
  })

  it('Prospecção Web: cidade e data de captura', () => {
    const f = { ...FILTRO_RELATORIO_VAZIO, cidade: 'Londrina', anos: ['2026'] }
    const pw = {
      cidade: 'Londrina',
      data_captura: '2026-02-01 10:00:00.000Z',
      created: '2025-01-01 10:00:00.000Z',
    } as TerrenoProspectado
    expect(prospeccaoWebPassaFiltro(pw, f)).toBe(true)
    expect(prospeccaoWebPassaFiltro({ ...pw, data_captura: '' }, f)).toBe(false)
  })
})

describe('filtro de origem do lead', () => {
  const t = (p: Partial<Terreno>) => ({ id: Math.random().toString(), ...p }) as Terreno
  const lista = [
    t({ id: 'reativo', origem_lead: 'Reativo' }),
    t({ id: 'ativa', origem_lead: 'Prospecção Ativa' }),
    t({ id: 'web', origem_lead: 'Prospecção Web' }),
    t({ id: 'ativa-web', origem_lead: 'Prospecção Ativa Web' }),
    t({ id: 'reciclado', origem_lead: 'Reativo', passou_reciclagem: true }),
    t({ id: 'sem-origem', origem_lead: '' }),
  ]
  const ids = (origem: FiltroRelatorio['origem']) =>
    filtrarTerrenosRelatorio(lista, { ...FILTRO_RELATORIO_VAZIO, origem }).map((x) => x.id)

  it('separa por origem e trata "Reciclagem" como quem passou pela reciclagem', () => {
    expect(ids('Reativo')).toEqual(['reativo', 'reciclado', 'sem-origem'])
    expect(ids('Prospecção Ativa')).toEqual(['ativa'])
    expect(ids('Prospecção Web')).toEqual(['web', 'ativa-web'])
    expect(ids('Reciclagem')).toEqual(['reciclado'])
    expect(ids('all')).toHaveLength(6)
  })

  it('nas seções de prospecção, só aparece a própria origem', () => {
    const f = { ...FILTRO_RELATORIO_VAZIO, origem: 'Reativo' as const }
    expect(prospeccaoAtivaPassaFiltro({ id: 'a' } as never, f)).toBe(false)
    expect(prospeccaoWebPassaFiltro({ id: 'w' } as never, f)).toBe(false)
    const ativa = { ...FILTRO_RELATORIO_VAZIO, origem: 'Prospecção Ativa' as const }
    expect(prospeccaoAtivaPassaFiltro({ id: 'a' } as never, ativa)).toBe(true)
    const rec = { ...FILTRO_RELATORIO_VAZIO, origem: 'Reciclagem' as const }
    expect(prospeccaoWebPassaFiltro({ id: 'w', passou_reciclagem: true } as never, rec)).toBe(true)
  })
})
