import { describe, expect, it } from 'vitest'
import {
  agruparUnidades,
  numeroBR,
  tipologiaDoTexto,
  unidadeDaLinha,
  detectarColunas,
  metaDasUnidades,
  unidadesComMapa,
  unidadesDaPlanilha,
  unidadesDoTexto,
} from './tabelaVendasImport'

describe('numeroBR', () => {
  it('entende o formato brasileiro', () => {
    expect(numeroBR('R$ 289.900,00')).toBe(289900)
    expect(numeroBR('1.234.567,89')).toBe(1234567.89)
    expect(numeroBR('45,32')).toBe(45.32)
    expect(numeroBR('289.900')).toBe(289900)
    expect(numeroBR('45.32')).toBe(45.32)
  })
})

describe('tipologiaDoTexto', () => {
  it('reconhece quartos, dormitórios e suítes', () => {
    expect(tipologiaDoTexto('Apto 2 dorm.')).toBe('2 quartos')
    expect(tipologiaDoTexto('3 quartos c/ suíte')).toBe('3 quartos (1 suíte)')
    expect(tipologiaDoTexto('2Q')).toBe('2 quartos')
    expect(tipologiaDoTexto('3 suítes')).toBe('3 suítes')
    expect(tipologiaDoTexto('Studio')).toBe('Studio')
  })
})

describe('unidadeDaLinha', () => {
  it('pega o maior valor como preço e a área com decimais', () => {
    const u = unidadeDaLinha('101  2 dorm  45,32 m²  R$ 29.000,00  R$ 1.200,00  R$ 289.900,00')!
    expect(u.preco).toBe(289900)
    expect(u.area).toBe(45.32)
    expect(u.tipologia).toBe('2 quartos')
    expect(u.unidade).toBe('101')
  })
  it('ignora linhas sem valor de unidade', () => {
    expect(unidadeDaLinha('Tabela válida até 31/12/2026')).toBeNull()
    expect(unidadeDaLinha('Entrada 10% · 60 parcelas')).toBeNull()
  })
})

describe('agruparUnidades', () => {
  it('agrupa por tipologia e área, com quantidade e preço médio', () => {
    const linhas = agruparUnidades(
      unidadesDoTexto([
        '101  2 quartos  45,32  R$ 280.000,00',
        '102  2 quartos  45,32  R$ 290.000,00',
        '103  3 quartos  62,10  R$ 395.000,00',
        'Total geral  R$ 965.000,00',
      ]),
    )
    expect(linhas).toEqual([
      { tipologia: '2 quartos', area_privativa: 45.32, preco: 285000, quantidade: 2 },
      { tipologia: '3 quartos', area_privativa: 62.1, preco: 395000, quantidade: 1 },
    ])
  })
})

describe('unidadesDaPlanilha', () => {
  it('usa o cabeçalho e escolhe a coluna do preço total', () => {
    const us = unidadesDaPlanilha([
      ['Tabela de vendas - Exemplo'],
      ['Unidade', 'Tipologia', 'Área privativa (m²)', 'Entrada', 'Valor total'],
      ['101', '2 dorm', 45.32, 28000, 280000],
      ['102', '2 dorm', 45.32, 29000, 290000],
      ['201', '3 dorm', 62.1, 39500, 395000],
    ])
    expect(us).toHaveLength(3)
    expect(us[0]).toMatchObject({
      unidade: '101',
      tipologia: '2 quartos',
      area: 45.32,
      preco: 280000,
    })
  })
})

describe('detectarColunas (layouts diferentes de construtoras)', () => {
  it('exportação de sistema de vendas: área interna e valor do imóvel, ignorando avaliação', () => {
    const p = detectarColunas([
      [
        'Cidade',
        'Unidade',
        'Tipologia',
        'Área interna',
        'Área do quintal',
        'Status da unidade',
        'Valor do Imóvel',
        'Valor da Avaliação',
        'Bom Pagador Total',
        'Versao da Tabela',
      ],
      [
        'Cidade X',
        'RESIDENCIAL EXEMPLO - TORRE 01 - APTO 101',
        '2 Q',
        43.6,
        0,
        'Disponível',
        290000,
        310000,
        5000,
        '1.0',
      ],
      [
        'Cidade X',
        'RESIDENCIAL EXEMPLO - TORRE 01 - APTO 102',
        '2 Q R',
        43.6,
        12.5,
        'Vendida',
        295000,
        312000,
        5000,
        '1.0',
      ],
    ])!
    expect(p.cabecalho[p.mapa.area]).toBe('Área interna')
    expect(p.cabecalho[p.mapa.preco]).toBe('Valor do Imóvel')
    const us = unidadesComMapa(p)
    expect(us.map((u) => u.tipologia)).toEqual(['2 quartos', '2 quartos (2 Q R)'])
    expect(metaDasUnidades(us)).toEqual({
      cidade: 'Cidade X',
      empreendimento: 'RESIDENCIAL EXEMPLO',
      disponiveis: 1,
    })
  })

  it('outro layout: apto, metragem, entrada, preço à vista e valor financiado', () => {
    const p = detectarColunas([
      ['Apto', 'Planta', 'Metragem', 'Entrada', 'Preço à vista', 'Valor financiado'],
      ['101', '3 dorm', '68,50', 'R$ 40.000,00', 'R$ 420.000,00', 'R$ 380.000,00'],
    ])!
    expect(p.cabecalho[p.mapa.preco]).toBe('Preço à vista')
    expect(unidadesComMapa(p)[0]).toMatchObject({
      area: 68.5,
      preco: 420000,
      tipologia: '3 quartos',
    })
  })

  it('usa a coluna escolhida pelo usuário quando ele corrige o mapa', () => {
    const p = detectarColunas([
      ['Unidade', 'Área', 'Valor tabela', 'Valor promocional'],
      ['101', 50, 300000, 285000],
    ])!
    expect(unidadesComMapa(p, { ...p.mapa, preco: 3 })[0].preco).toBe(285000)
  })
})
