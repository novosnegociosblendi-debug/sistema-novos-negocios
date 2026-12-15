onRecordAfterUpdateSuccess((e) => {
  const previous = e.record.original().getString('fase')
  const current = e.record.getString('fase')
  if (previous !== current) {
    const collection = $app.findCollectionByNameOrId('historico_fases')
    const entry = new Record(collection)
    entry.set('terreno', e.record.id)
    entry.set('fase_anterior', previous)
    entry.set('fase_nova', current)
    $app.save(entry)
  }
  e.next()
}, 'terrenos')
