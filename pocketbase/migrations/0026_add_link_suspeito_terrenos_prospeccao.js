migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('terrenos_prospeccao')
    if (col) {
      if (!col.fields.getByName('link_suspeito')) {
        col.fields.add(new BoolField({ name: 'link_suspeito' }))
      }
      if (!col.fields.getByName('link_motivo_suspeito')) {
        col.fields.add(new TextField({ name: 'link_motivo_suspeito' }))
      }
      app.save(col)
    }

    // Heurística de classificação retroativa nos registros existentes
    const records = app.findRecordsByFilter('terrenos_prospeccao', "id != ''", 'created', 1000, 0)
    for (let i = 0; i < records.length; i++) {
      const rec = records[i]
      const link = (rec.getString('link_anuncio') || '').toLowerCase().trim()
      let suspeito = false
      let motivo = ''

      if (
        link.indexOf('/buscar/') > -1 ||
        link.indexOf('/busca/') > -1 ||
        link.indexOf('tudo-imovel.php') > -1 ||
        link.indexOf('/comprar/londrina-pr/terreno') > -1 ||
        link.indexOf('/imoveis/a-venda/terreno/londrina') > -1 ||
        link.indexOf('area_minima') > -1 ||
        link.indexOf('pagina-') > -1 ||
        link.indexOf('/pagina/') > -1 ||
        link.indexOf('ordem-') > -1
      ) {
        suspeito = true
        motivo = 'Link aponta para busca ou listagem geral de imóveis'
      }

      rec.set('link_suspeito', suspeito)
      if (motivo) {
        rec.set('link_motivo_suspeito', motivo)
      }
      app.save(rec)
    }
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('terrenos_prospeccao')
      if (col) {
        if (col.fields.getByName('link_suspeito')) {
          col.fields.removeByName('link_suspeito')
        }
        if (col.fields.getByName('link_motivo_suspeito')) {
          col.fields.removeByName('link_motivo_suspeito')
        }
        app.save(col)
      }
    } catch (_) {}
  },
)
