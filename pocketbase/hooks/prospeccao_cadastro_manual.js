/**
 * OnCreate hook para terrenos_prospeccao.
 * Garante default de origem_cadastro = 'automatico' quando o campo não é enviado
 * (criação de registros no cliente fora do fluxo varredura manual que envia o campo).
 */
onRecordCreate((e) => {
  try {
    if ((e.record.getString('origem_cadastro') || '') === '') {
      e.record.set('origem_cadastro', 'automatico')
    }
  } catch (err) {
    console.warn('[prospeccao_cadastro_manual] erro no onRecordCreate:', err)
  }
  e.next()
}, 'terrenos_prospeccao')
