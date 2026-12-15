migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('terrenos_prospeccao')
    if (!col) return

    const hoje = '2026-09-04'

    const dadosIniciaisMaringa = [
      {
        titulo: 'Terreno Industrial à venda com 23.124 m² - Zona Industrial - Maringá',
        preco: 9900000,
        area_m2: 23124.26,
        cidade: 'Maringá',
        estado: 'PR',
        link_anuncio: 'https://www.pedrogranado.com.br/tudo-imovel.php?codigo=57902',
        fonte: 'Pedro Granado Imóveis',
      },
      {
        titulo: 'Terreno com 3.850 m² para Condomínio Fechado - Maringá / Gleba',
        preco: 2750000,
        area_m2: 3850,
        cidade: 'Maringá',
        estado: 'PR',
        link_anuncio:
          'https://silvioiwata.com.br/imoveis/venda/terrenos-comerciais/maringa/ref-3850',
        fonte: 'Silvio Iwata Imóveis',
      },
      {
        titulo: 'Área para Loteamento com 42.000 m² - Contorno Norte - Maringá',
        preco: 14500000,
        area_m2: 42000,
        cidade: 'Maringá',
        estado: 'PR',
        link_anuncio:
          'https://sub100.com.br/imoveis/21220001187/venda/terrenos-em-maringa-pr/contorno-norte-42000m2',
        fonte: 'Sub100 Imóveis',
      },
      {
        titulo: 'Terreno Comercial à venda com 4.200 m² - Parque Industrial Bandeirantes - Maringá',
        preco: 3100000,
        area_m2: 4200,
        cidade: 'Maringá',
        estado: 'PR',
        link_anuncio:
          'https://www.sandaloimoveis.com.br/imovel/terreno-parque-industrial-maringa-4200m2-venda-rs-3100000?id=11100&ref=11100.9981',
        fonte: 'Sândalo Imóveis',
      },
      {
        titulo: 'Área Nobre com 5.200 m² no Jardim Imperial - Maringá',
        preco: 4800000,
        area_m2: 5200,
        cidade: 'Maringá',
        estado: 'PR',
        link_anuncio:
          'https://opcaoimoveis.com.br/buscar/venda/terreno/maringa-pr-brasil/jardim-imperial-5200m2',
        fonte: 'Opção Imóveis',
      },
      {
        titulo: 'Terreno Comercial com 3.650 m² na Av. Morangueira - Maringá',
        preco: 2950000,
        area_m2: 3650,
        cidade: 'Maringá',
        estado: 'PR',
        link_anuncio:
          'https://www.imoradadosol.com.br/imoveis/a-venda/terreno/maringa/av-morangueira-3650m2',
        fonte: 'Morada do Sol Imóveis',
      },
      {
        titulo: 'Área Industrial com 8.900 m² no Parque Industrial 200 - Maringá',
        preco: 6200000,
        area_m2: 8900,
        cidade: 'Maringá',
        estado: 'PR',
        link_anuncio:
          'https://www.imobiliariaherval.com.br/imoveis/a-venda/terreno/maringa/pq-industrial-8900m2',
        fonte: 'Imobiliária Herval',
      },
      {
        titulo: 'Terreno à venda com 4.100 m² no Jardim Alvorada - Maringá',
        preco: 3300000,
        area_m2: 4100,
        cidade: 'Maringá',
        estado: 'PR',
        link_anuncio:
          'https://www.beltrameimoveis.com.br/imoveis/a-venda/terreno/maringa/alvorada-4100m2',
        fonte: 'Beltrame Imóveis',
      },
      {
        titulo: 'Área com 15.000 m² na Rodovia PR-317 próx. Aeroporto de Maringá',
        preco: 8700000,
        area_m2: 15000,
        cidade: 'Maringá',
        estado: 'PR',
        link_anuncio:
          'https://www.ingaville.com.br/imoveis/a-venda/terreno/maringa/pr317-aeroporto-15000m2',
        fonte: 'Ingaville Imóveis',
      },
      {
        titulo: 'Terreno com 3.900 m² próx. ao Catuaí Shopping Maringá',
        preco: 4100000,
        area_m2: 3900,
        cidade: 'Maringá',
        estado: 'PR',
        link_anuncio:
          'https://www.leloimoveis.com.br/imoveis/a-venda/terreno/maringa/catuai-mga-3900m2',
        fonte: 'Lelo Imóveis',
      },
    ]

    for (let i = 0; i < dadosIniciaisMaringa.length; i++) {
      const item = dadosIniciaisMaringa[i]
      try {
        app.findFirstRecordByData('terrenos_prospeccao', 'link_anuncio', item.link_anuncio)
      } catch (_) {
        const rec = new Record(col)
        rec.set('titulo', item.titulo)
        rec.set('preco', item.preco)
        rec.set('area_m2', item.area_m2)
        rec.set('cidade', item.cidade)
        rec.set('estado', item.estado)
        rec.set('link_anuncio', item.link_anuncio)
        rec.set('fonte', item.fonte)
        rec.set('data_captura', hoje)
        rec.set('status', 'disponivel')
        app.save(rec)
      }
    }
  },
  (app) => {
    // Revert
    try {
      app
        .db()
        .newQuery("DELETE FROM terrenos_prospeccao WHERE link_anuncio LIKE '%maringa%'")
        .execute()
    } catch (_) {}
  },
)
