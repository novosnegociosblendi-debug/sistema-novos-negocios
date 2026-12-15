/// <reference path="../pb_data/types.d.ts" />
// Hook: ao marcar um terreno como "Desqualificado", move-o para a fase de
// descarte correspondente à origem, gravando fase_origem_descarte SEM o
// prefixo "Descarte" (convenção do projeto).
onRecordUpdate((e) => {
  const result = e.record.getString('qualificacao_resultado')
  if (result === 'Desqualificado') {
    const origemAtual = e.record.getString('fase_origem_descarte')
    const faseAtual = e.record.getString('fase')
    const origem = origemAtual && !origemAtual.startsWith('Descarte') ? origemAtual : faseAtual
    let faseDestino = 'Descarte – Qualificação'
    if (origem.includes('Pré-Qualificação') || origem.includes('Pré-qualificação')) {
      faseDestino = 'Descarte – Pré-qualificação'
    } else if (origem.includes('Estudo')) {
      faseDestino = 'Descarte – Estudo de Implantação'
    } else if (origem.includes('Proposta')) {
      faseDestino = 'Descarte – Proposta'
    } else if (origem.includes('Contrato')) {
      faseDestino = 'Descarte – Contrato'
    }
    e.record.set('fase', faseDestino)
    if (origem && !origem.startsWith('Descarte')) {
      e.record.set('fase_origem_descarte', origem)
    }
    if (!e.record.getString('descartado_em')) {
      e.record.set('descartado_em', new Date().toISOString())
    }
  }
  e.next()
}, 'terrenos')
