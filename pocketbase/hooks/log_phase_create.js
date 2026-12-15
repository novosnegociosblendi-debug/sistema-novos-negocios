onRecordAfterCreateSuccess((e) => {
  if (
    $os.getenv('SKIP_CARGA_EM_LOTE') === 'true' ||
    e.record.getString('origem_lead') === 'Planilha Report' ||
    e.record.getString('origem_lead') === 'Relatório Skipe'
  ) {
    return e.next()
  }
  const collection = $app.findCollectionByNameOrId('historico_fases')
  const entry = new Record(collection)
  entry.set('terreno', e.record.id)
  entry.set('fase_anterior', '')
  entry.set('fase_nova', e.record.getString('fase') || 'Recebimento')
  $app.save(entry)
  e.next()
}, 'terrenos')
