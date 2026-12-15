migrate(
  (app) => {
    // Atualizar os registros de terrenos_prospeccao com a nova heurística refinada de detecção de busca
    const isUrlBuscaOuListagem = (urlStr) => {
      if (!urlStr) return true
      let clean = String(urlStr).toLowerCase().trim()

      if (
        clean.indexOf('pagina=') > -1 ||
        clean.indexOf('pagina-') > -1 ||
        clean.indexOf('/pagina/') > -1 ||
        clean.indexOf('ordem-') > -1 ||
        clean.indexOf('ordem=') > -1 ||
        clean.indexOf('area_minima') > -1 ||
        clean.indexOf('area-total-') > -1
      ) {
        return true
      }

      const termosListagem = [
        '/buscar',
        '/busca',
        '/pesquisa',
        '/resultado',
        '/resultados',
        '/comprar/londrina/terreno',
        '/comprar/maringa/terreno',
        '/venda/terrenos',
      ]
      for (let i = 0; i < termosListagem.length; i++) {
        const t = termosListagem[i]
        if (clean === t || clean.endsWith(t) || clean.endsWith(t + '/')) {
          return true
        }
      }

      try {
        const parsed = new URL(urlStr)
        const pathname = parsed.pathname.replace(/\/+$/, '')
        if (!pathname || pathname === '' || pathname === '/') return true
        const segments = pathname.split('/').filter(Boolean)
        if (
          segments.length <= 1 &&
          ['imoveis', 'venda', 'comprar', 'alugar', 'buscar'].indexOf(segments[0]) > -1
        ) {
          return true
        }
      } catch (_) {}

      return false
    }

    const records = app.findRecordsByFilter(
      'terrenos_prospeccao',
      "link_anuncio != ''",
      'created',
      1000,
      0,
    )
    for (let i = 0; i < records.length; i++) {
      const rec = records[i]
      const link = rec.getString('link_anuncio')
      const suspeito = isUrlBuscaOuListagem(link)
      rec.set('link_suspeito', suspeito)
      rec.set(
        'link_motivo_suspeito',
        suspeito ? 'URL capturada tem padrão de página de busca ou listagem' : '',
      )
      app.save(rec)
    }
  },
  (app) => {},
)
