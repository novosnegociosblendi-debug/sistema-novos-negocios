import { describe, expect, it } from 'vitest'
import { resumirEmpreendimento, resumirPorRegiao } from './mercado'
import type { EmpreendimentoMercado } from '@/types/mercado'

const emp = (p: Partial<EmpreendimentoMercado>): EmpreendimentoMercado => ({
  id: Math.random().toString(36).slice(2),
  nome: 'Exemplo',
  cidade: 'Londrina',
  tabela_vendas: [],
  created: '',
  updated: '',
  ...p,
})

describe('resumirEmpreendimento', () => {
  it('calcula ticket e R$/m² ponderados pela quantidade', () => {
    const r = resumirEmpreendimento(
      emp({
        tabela_vendas: [
          { tipologia: '2Q', area_privativa: 40, preco: 200000, quantidade: 3 },
          { tipologia: '3Q', area_privativa: 60, preco: 330000, quantidade: 1 },
        ],
        total_unidades: 100,
        unidades_disponiveis: 25,
      }),
    )
    expect(r.ticketMedio).toBe((200000 * 3 + 330000) / 4)
    expect(r.m2Medio).toBe((200000 * 3 + 330000) / (40 * 3 + 60))
    expect(r.m2Min).toBe(5000)
    expect(r.m2Max).toBe(5500)
    expect(r.percentualVendido).toBe(0.75)
  })
  it('ignora linhas sem preço', () => {
    const r = resumirEmpreendimento(
      emp({ tabela_vendas: [{ tipologia: 'x', area_privativa: 40, preco: null }] }),
    )
    expect(r.ticketMedio).toBeNull()
  })
})

describe('resumirPorRegiao', () => {
  it('agrupa por cidade ignorando acento e maiúsculas', () => {
    const lista = [
      emp({
        cidade: 'Cambé',
        tabela_vendas: [{ tipologia: '2Q', area_privativa: 40, preco: 200000 }],
      }),
      emp({
        cidade: 'cambe',
        tabela_vendas: [{ tipologia: '2Q', area_privativa: 40, preco: 240000 }],
      }),
      emp({ cidade: 'Londrina' }),
    ]
    const r = resumirPorRegiao(lista, 'cidade')
    expect(r[0].empreendimentos).toBe(2)
    expect(r[0].ticketMedio).toBe(220000)
    expect(r[0].m2Medio).toBe(5500)
  })
})

describe('distanciaKm', () => {
  it('calcula a distância entre dois pontos', async () => {
    const { distanciaKm } = await import('./mercado')
    // 0,01° de latitude ≈ 1,11 km
    expect(distanciaKm({ lat: -23.3, lng: -51.16 }, { lat: -23.31, lng: -51.16 })).toBeCloseTo(1.11, 1)
  })
})
