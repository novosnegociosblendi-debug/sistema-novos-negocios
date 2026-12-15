migrate((app) => {
  // Teste de $os e outros globals
  const audit = app.findCollectionByNameOrId('audit_relatorio')
  const rec = new Record(audit)
  rec.set(
    'resultado',
    JSON.stringify({
      date: new Date().toISOString(),
      os: typeof $os !== 'undefined' ? Object.keys($os) : null,
      globalKeys: Object.keys(this || {}),
    }),
  )
  app.save(rec)
})
