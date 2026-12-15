/// <reference path="../pb_data/types.d.ts" />
// Oculta o campo `vector` (embedding de busca semântica) em TODAS as respostas
// da coleção `terrenos`: listagem, detalhe, realtime, create/update e expand.
// O embedding continua sendo gravado e usado pela busca inteligente
// (/backend/v1/search/terrenos via $vectors.search, server-side) — ele só deixa
// de ser baixado para o navegador, eliminando megabytes por carregamento.
onRecordEnrich((e) => {
  try {
    e.record.hide('vector')
  } catch (_) {}
  e.next()
}, 'terrenos')
