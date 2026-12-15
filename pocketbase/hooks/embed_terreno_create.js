/// <reference path="../pb_data/types.d.ts" />
// Geração de embedding para busca semântica — DESACOPLADA do caminho de escrita.
//
// Causa raiz dos travamentos de 30–77s nas listagens: o hook antigo chamava
// $ai.embed() (HTTP para a API de embeddings) dentro do onRecordAfterCreate/
// onRecordAfterUpdate. Qualquer lentidão da API travava o JSVM inteiro —
// incluindo listagens de terrenos e realtime — até a chamada responder.
//
// Estratégia (sem mudança de funcionalidade): a escrita apenas agenda o id numa
// fila em pb_data; um cron de 1 minuto processa a fila em lote, fora do caminho
// crítico. O `vector` continua gravado e usado normalmente pela busca
// /backend/v1/search/terrenos — apenas alguns segundos depois.
// IMPORTANTE (JSVM v0.23+): cada callback roda num pool de VM separado, sem
// acesso a declarações top-level — toda a lógica fica inline nos callbacks.

// ---------------------------------------------------------------------------
// 1) CREATE: apenas enfileira o id (fila em pb_data/embed_fila_terrenos.json)
// ---------------------------------------------------------------------------
onRecordAfterCreateSuccess((e) => {
  if (
    $os.getenv('SKIP_CARGA_EM_LOTE') === 'true' ||
    e.record.getString('origem_lead') === 'Planilha Report' ||
    e.record.getString('origem_lead') === 'Relatório Skipe'
  ) {
    return e.next()
  }
  try {
    const FILA = ($os.getenv('PB_DATA_DIR') || './pb_data') + '/embed_fila_terrenos.json'
    let fila = []
    try {
      const parsed = JSON.parse($os.readFile(FILA))
      if (Array.isArray(parsed)) fila = parsed
      else if (parsed && Array.isArray(parsed.ids)) fila = parsed.ids
      else fila = []
    } catch (_) {
      fila = []
    }
    fila = fila.filter((x) => typeof x === 'string')
    if (fila.indexOf(e.record.id) === -1) {
      fila.push(e.record.id)
      $os.writeFile(
        FILA,
        JSON.stringify({ ids: fila.slice(-2000), atualizado: new Date().toISOString() }),
      )
    }
  } catch (err) {
    console.warn('[embed_fila] falha ao enfileirar terreno ' + e.record.id + ':', err)
  }
  e.next()
}, 'terrenos')

// ---------------------------------------------------------------------------
// 2) UPDATE: idem, apenas se os campos indexados mudaram
// ---------------------------------------------------------------------------
onRecordAfterUpdateSuccess((e) => {
  try {
    const changed =
      e.record.getString('titulo') !== e.record.original().getString('titulo') ||
      e.record.getString('endereco') !== e.record.original().getString('endereco') ||
      e.record.getString('cidade') !== e.record.original().getString('cidade') ||
      e.record.getString('descricao') !== e.record.original().getString('descricao') ||
      e.record.getString('topografia') !== e.record.original().getString('topografia')
    if (!changed) return e.next()

    const FILA = ($os.getenv('PB_DATA_DIR') || './pb_data') + '/embed_fila_terrenos.json'
    let fila = []
    try {
      const parsed = JSON.parse($os.readFile(FILA))
      if (Array.isArray(parsed)) fila = parsed
      else if (parsed && Array.isArray(parsed.ids)) fila = parsed.ids
      else fila = []
    } catch (_) {
      fila = []
    }
    fila = fila.filter((x) => typeof x === 'string')
    if (fila.indexOf(e.record.id) === -1) {
      fila.push(e.record.id)
      $os.writeFile(
        FILA,
        JSON.stringify({ ids: fila.slice(-2000), atualizado: new Date().toISOString() }),
      )
    }
  } catch (err) {
    console.warn('[embed_fila] falha ao enfileirar update do terreno:', err)
  }
  e.next()
}, 'terrenos')

// ---------------------------------------------------------------------------
// 3) CRON de 1 minuto: processa a fila em lote, fora do caminho de escrita
// ---------------------------------------------------------------------------
cronAdd('embed_terrenos_fila', '* * * * *', () => {
  const FILA = ($os.getenv('PB_DATA_DIR') || './pb_data') + '/embed_fila_terrenos.json'
  let fila = []
  try {
    const parsed = JSON.parse($os.readFile(FILA))
    if (Array.isArray(parsed)) fila = parsed
    else if (parsed && Array.isArray(parsed.ids)) fila = parsed.ids
    else fila = []
  } catch (_) {
    fila = []
  }
  fila = fila.filter((x) => typeof x === 'string')
  if (fila.length === 0) return

  try {
    $os.writeFile(FILA, JSON.stringify({ ids: [], atualizado: new Date().toISOString() }))
  } catch (_) {}

  const lote = fila.slice(0, 150)
  let ok = 0
  let falhas = 0
  const falhados = []
  for (let i = 0; i < lote.length; i++) {
    try {
      const rec = $app.findRecordById('terrenos', lote[i])
      const text = (
        rec.getString('titulo') +
        '\n' +
        rec.getString('endereco') +
        '\n' +
        rec.getString('cidade') +
        '\n' +
        rec.getString('descricao') +
        '\n' +
        rec.getString('topografia')
      ).trim()
      if (!text) continue
      const result = $ai.embed({ input: text })
      rec.set('vector', result.data[0].embedding)
      $app.save(rec)
      ok++
    } catch (err) {
      falhas++
      falhados.push(lote[i])
      if (falhas <= 3) console.warn('[embed_fila] falha ao embutir terreno ' + lote[i] + ':', err)
    }
  }

  if (falhados.length > 0) {
    // Recoloca os falhados no final da fila para nova tentativa no próximo ciclo
    try {
      const parsed = JSON.parse($os.readFile(FILA))
      let atual = []
      if (Array.isArray(parsed)) atual = parsed
      else if (parsed && Array.isArray(parsed.ids)) atual = parsed.ids
      atual = atual.filter((x) => typeof x === 'string')
      const jaRecolocado = atual.filter((x) => falhados.indexOf(x) === -1)
      $os.writeFile(
        FILA,
        JSON.stringify({
          ids: jaRecolocado.concat(falhados).slice(-2000),
          atualizado: new Date().toISOString(),
        }),
      )
    } catch (_) {}
  }

  if (ok > 0 || falhas > 0) {
    console.log(
      '[embed_fila] lote: ' +
        ok +
        ' ok, ' +
        falhas +
        ' falhas, ' +
        (fila.length - lote.length) +
        ' restantes',
    )
  }
})
