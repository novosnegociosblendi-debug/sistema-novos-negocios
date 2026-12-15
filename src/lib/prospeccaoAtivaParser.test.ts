import { describe, it, expect } from 'vitest'
import {
  normalizarChave,
  aplicarMapeamentoProspeccao,
  COLUNAS_MAPEAMENTO_PROSPECCAO,
} from './prospeccaoAtivaParser'

describe('prospeccaoAtivaParser - Mapeamento e Regras de Título/Parceiro', () => {
  it('mapeia "Nome completo" e variações com alias para parceiro_1_nome', () => {
    const aliasVariacoes = [
      'Nome completo',
      'Nome Completo',
      'Nome',
      'Corretor',
      'Parceiro',
      'Nome do Parceiro',
      'Nome do Corretor',
    ]

    for (const header of aliasVariacoes) {
      const norm = normalizarChave(header)
      const fieldDef = COLUNAS_MAPEAMENTO_PROSPECCAO.parceiro_1_nome
      const matched = fieldDef.aliases.some((alias) => norm === alias || norm.includes(alias))
      expect(
        matched,
        `Header "${header}" (norm: "${norm}") deveria mapear para parceiro_1_nome`,
      ).toBe(true)
    }
  })

  it('nunca usa valor/preço/área como título e usa endereço quando presente', () => {
    const rows = [
      {
        'Nome completo': 'FRANCISCO CILIÃO TORRES',
        Empresa: 'F. CILIÃO TORRES',
        'E-mail': 'f.ciliaotorres@outlook.com',
        Telefone: '+55 43 99934-1313',
        Preco: '7900000',
        Endereco: 'Rua Santos, 450',
        Cidade: 'Londrina',
      },
    ]

    const mapping = {
      'Nome completo': 'parceiro_1_nome',
      Empresa: 'empresa',
      'E-mail': 'email',
      Telefone: 'parceiro_1_celular',
      Preco: 'titulo', // Erroneamente mapeado pelo usuário como título
      Endereco: 'endereco',
      Cidade: 'municipio',
    }

    const { items } = aplicarMapeamentoProspeccao(rows, mapping)
    expect(items.length).toBe(1)
    const t = items[0]
    expect(t.parceiro_1_nome).toBe('FRANCISCO CILIÃO TORRES')
    expect(t.empresa).toBe('F. CILIÃO TORRES')
    expect(t.email).toBe('f.ciliaotorres@outlook.com')
    expect(t.parceiro_1_celular).toBe('+55 43 99934-1313')
    // Título nunca deve ser 7900000
    expect(t.titulo).not.toBe('7900000')
    expect(t.titulo).toBe('Terreno — Rua Santos, 450, Londrina')
  })

  it('usa nome do parceiro quando não houver endereço nem título válido', () => {
    const rows = [
      {
        'Nome completo': 'Ricardo Vercesi',
        Empresa: 'Ricardo Vercesi',
        'E-mail': 'ricardovercesi@live.com',
        Telefone: '+55 44 99912-6484',
        Valor: '0.01',
      },
    ]

    const mapping = {
      'Nome completo': 'parceiro_1_nome',
      Empresa: 'empresa',
      'E-mail': 'email',
      Telefone: 'parceiro_1_celular',
      Valor: 'titulo',
    }

    const { items } = aplicarMapeamentoProspeccao(rows, mapping)
    expect(items.length).toBe(1)
    const t = items[0]
    expect(t.parceiro_1_nome).toBe('Ricardo Vercesi')
    expect(t.titulo).toBe('Terreno — Ricardo Vercesi')
  })

  it('não usa "Prospecção" no título se for registro genérico', () => {
    const rows = [
      {
        'Nome completo': 'Prospecção',
        'E-mail': 'ni.ni@gmail.com',
        Telefone: '+55 41 99999-9999',
        Endereco: 'Av. Higienópolis, 1000',
        Cidade: 'Londrina',
      },
    ]

    const mapping = {
      'Nome completo': 'parceiro_1_nome',
      'E-mail': 'email',
      Telefone: 'parceiro_1_celular',
      Endereco: 'endereco',
      Cidade: 'municipio',
    }

    const { items } = aplicarMapeamentoProspeccao(rows, mapping)
    expect(items.length).toBe(1)
    const t = items[0]
    expect(t.parceiro_1_nome).toBe('Prospecção')
    expect(t.titulo).toBe('Terreno — Av. Higienópolis, 1000, Londrina')
  })
})
