migrate(
  (app) => {
    // 0070: Diagnosticar fs e arquivos disponíveis para o PocketBase
    const colAudit = app.findCollectionByNameOrId('audit_relatorio')

    // Adiciona campo resultado se não tiver
    if (!colAudit.fields.getByName('resultado')) {
      colAudit.fields.add(new TextField({ name: 'resultado' }))
      app.save(colAudit)
    }

    const info = {}
    try {
      info.pwd = $os.getenv('PWD') || ''
    } catch (_) {}

    const paths = [
      'src/assets/relatorio-skipe-c135d.xlsx',
      './src/assets/relatorio-skipe-c135d.xlsx',
      '../src/assets/relatorio-skipe-c135d.xlsx',
      'package.json',
      './package.json',
      'pb_hooks',
      'pb_migrations',
    ]

    for (const p of paths) {
      try {
        const s = $os.stat(p)
        info[p] = { ok: true, size: s.size() }
      } catch (err) {
        info[p] = { ok: false, error: String(err) }
      }
    }

    const rec = new Record(colAudit)
    rec.set('resultado', JSON.stringify(info))
    app.save(rec)
  },
  (app) => {},
)
