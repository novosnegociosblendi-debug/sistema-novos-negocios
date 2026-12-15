import { describe, it, expect } from 'vitest'
import {
  parseExcelDate,
  mapFase,
  parseNumber,
  parseArea,
  autoSuggestField,
  applyMappingAndParseRows,
} from './pipefyParser'

describe('pipefyParser - Testes da Planilha Report', () => {
  it('converte datas no formato Thu Oct 06 2022 17:04:18 GMT+0000 corretamente', () => {
    const raw = 'Thu Oct 06 2022 17:04:18 GMT+0000 (Coordinated Universal Time)'
    expect(parseExcelDate(raw)).toBe('2022-10-06')
  })

  it('converte datas no formato brasileiro DD/MM/AAAA corretamente', () => {
    expect(parseExcelDate('06/10/2022')).toBe('2022-10-06')
    expect(parseExcelDate('6/10/2022')).toBe('2022-10-06')
  })

  it('mapeia todas as fases com prefixo Descarte para Descarte', () => {
    expect(mapFase('Descarte Pré-Qualificação')).toBe('Descarte')
    expect(mapFase('Descarte Qualificação')).toBe('Descarte')
    expect(mapFase('Descarte em Proposta')).toBe('Descarte')
    expect(mapFase('Descarte Estudo de Implantação')).toBe('Descarte')
    expect(mapFase('Descarte')).toBe('Descarte')
  })

  it('preserva 0.01 como placeholder intencional de preço', () => {
    expect(parseNumber(0.01)).toBe(0.01)
    expect(parseNumber('0.01')).toBe(0.01)
    expect(parseNumber('0,01')).toBe(0.01)
  })

  describe('parseArea - normalização correta de Área Total (m²)', () => {
    it('ponto seguido de EXATAMENTE 3 dígitos e nada depois = separador de milhar -> remove o ponto', () => {
      expect(parseArea('7.094')).toBe(7094)
      expect(parseArea('11.071')).toBe(11071)
      expect(parseArea('1.234.567')).toBe(1234567)
      expect(parseArea('12.759')).toBe(12759)
      expect(parseArea('6.325')).toBe(6325)
    })

    it('qualquer outro caso com ponto = decimal', () => {
      expect(parseArea('23555.59')).toBe(23555.59)
      expect(parseArea('4035.83')).toBe(4035.83)
      expect(parseArea('10.5')).toBe(10.5)
      expect(parseArea('100.25')).toBe(100.25)
      expect(parseArea('1500.5')).toBe(1500.5)
    })

    it('número puro sem ponto fica como está', () => {
      expect(parseArea('173337')).toBe(173337)
      expect(parseArea(173337)).toBe(173337)
      expect(parseArea('500')).toBe(500)
    })

    it('vírgula como decimal também é tratada corretamente', () => {
      expect(parseArea('4035,83')).toBe(4035.83)
      expect(parseArea('23555,59')).toBe(23555.59)
      expect(parseArea('10,5')).toBe(10.5)
    })
  })

  it('sugere campos automaticamente a partir dos cabeçalhos da planilha Report', () => {
    expect(autoSuggestField('Endereço Completo')).toBe('endereco')
    expect(autoSuggestField('Fase atual')).toBe('fase')
    expect(autoSuggestField('Criado em')).toBe('data_descarte')
    expect(autoSuggestField('Área Total (m²)')).toBe('area_m2')
    expect(autoSuggestField('Nome completo do corretor')).toBe('corretor_nome')
    expect(autoSuggestField('Empresa')).toBe('corretor_empresa')
    expect(autoSuggestField('Cidade')).toBe('cidade')
    expect(autoSuggestField('Condição de Negociação')).toBe('condicao_negociacao')
    expect(autoSuggestField('Motivo para descarte')).toBe('motivo_descarte')
    expect(autoSuggestField('E-mail')).toBe('corretor_email')
    expect(autoSuggestField('Telefone / Celular do parceiro')).toBe('telefone')
    expect(autoSuggestField('Valor do Terreno')).toBe('preco')
  })

  it('processa linha com array de condição de negociação e motivo de descarte', () => {
    const raw = [
      {
        'Endereço Completo': 'Travessa Francisco Lopes Da Silva, Botiatuva',
        'Fase atual': 'Descarte Pré-Qualificação',
        'Criado em': 'Thu Oct 06 2022 17:04:18 GMT+0000 (Coordinated Universal Time)',
        'Área Total (m²)': 23555.59,
        'Nome completo do corretor': 'Ana Paula',
        Empresa: 'Clarim Imóveis',
        Cidade: 'Campo Largo',
        'Condição de Negociação':
          'Aceita Permuta Financeira, Aceita Permuta Física no Local, Outro inválido ignorado',
        'Motivo para descarte': 'Zoneamento não permissível',
        'E-mail': 'anapaula@clarim.com.br',
        'Telefone / Celular do parceiro': '+55 41 99218-6776',
        'Valor do Terreno': 0.01,
      },
    ]

    const mapping = {
      'Endereço Completo': 'endereco' as const,
      'Fase atual': 'fase' as const,
      'Criado em': 'data_descarte' as const,
      'Área Total (m²)': 'area_m2' as const,
      'Nome completo do corretor': 'corretor_nome' as const,
      Empresa: 'corretor_empresa' as const,
      Cidade: 'cidade' as const,
      'Condição de Negociação': 'condicao_negociacao' as const,
      'Motivo para descarte': 'motivo_descarte' as const,
      'E-mail': 'corretor_email' as const,
      'Telefone / Celular do parceiro': 'telefone' as const,
      'Valor do Terreno': 'preco' as const,
    }

    const rows = applyMappingAndParseRows(raw, mapping)
    expect(rows.length).toBe(1)
    const item = rows[0]
    expect(item.fase).toBe('Descarte')
    expect(item.fase_origem_descarte).toBe('Pré-Qualificação')
    expect(item.motivo_descarte).toBe('Zoneamento não permissível')
    expect(item.preco).toBe(0.01)
    expect(item.descartado_em).toBe('2022-10-06')
    expect(item.condicao_negociacao).toEqual([
      'Aceita Permuta Financeira',
      'Aceita Permuta Física no Local',
    ])
  })
})
