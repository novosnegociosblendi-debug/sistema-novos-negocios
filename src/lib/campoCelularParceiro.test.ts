import { describe, it, expect } from 'vitest'
import {
  normalizarTelefoneComparacao,
  limparDigitosTelefone,
  telefonesIguais,
} from '@/services/crm-parceiros-contato'
import { formatarMascaraTelefone } from '@/components/CampoCelularParceiro'

describe('Normalização e comparação de telefones de parceiros', () => {
  it('remove máscara, traços, espaços e parênteses', () => {
    expect(limparDigitosTelefone('(41) 99999-9999')).toBe('41999999999')
    expect(limparDigitosTelefone('41 98888-7777')).toBe('41988887777')
  })

  it('remove o prefixo DDI +55', () => {
    expect(limparDigitosTelefone('+55 41 99999-9999')).toBe('41999999999')
    expect(limparDigitosTelefone('+5541999999999')).toBe('41999999999')
    expect(normalizarTelefoneComparacao('+55 (41) 98888-1234')).toBe('41988881234')
  })

  it('compara números iguais com formatações diferentes e prefixo +55', () => {
    // Requisito verbatim: "41 99999-9999" deve achar "+55 41 99999-9999"
    expect(telefonesIguais('41 99999-9999', '+55 41 99999-9999')).toBe(true)
    expect(telefonesIguais('(41) 99999-9999', '+5541999999999')).toBe(true)
    expect(telefonesIguais('+55 41 99999-9999', '(41) 99999-9999')).toBe(true)
    expect(telefonesIguais('41999999999', '41 99999-9999')).toBe(true)
  })

  it('diferencia números distintos', () => {
    expect(telefonesIguais('41 99999-9999', '41 98888-8888')).toBe(false)
    expect(telefonesIguais('', '41 99999-9999')).toBe(false)
    expect(telefonesIguais('123', '123')).toBe(false) // Menor que 8 dígitos
  })

  it('formata mascara de telefone brasileiro corretamente', () => {
    expect(formatarMascaraTelefone('41999999999')).toBe('(41) 99999-9999')
    expect(formatarMascaraTelefone('4133334444')).toBe('(41) 3333-4444')
    expect(formatarMascaraTelefone('419')).toBe('(41) 9')
  })
})
