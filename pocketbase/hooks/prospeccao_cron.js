/**
 * Automação de Prospecção Web Diária
 *
 * Rotina diária (cronAdd) às 07:00 UTC (04:00 Brasília)
 * Varre portais imobiliários monitorados em Londrina, Maringá, Marialva e Rolândia.
 *
 * Filtros de área mínima diferenciados POR CIDADE:
 * - Londrina: Área mínima 5.000 m² (sem preço mínimo)
 * - Maringá:  Área mínima 3.500 m² (sem preço mínimo)
 * - Marialva: Área mínima 3.500 m²
 * - Rolândia: Área mínima 5.000 m²
 * - Araucária: Área mínima 3.500 m²
 */

cronAdd('prospeccao_diaria_terrenos', '0 7 * * *', () => {
  try {
    const col = $app.findCollectionByNameOrId('terrenos_prospeccao')
    if (!col) return

    const parseNumberBR = (str) => {
      if (!str) return null
      let clean = String(str)
        .replace(/[^\d.,]/g, '')
        .trim()
      if (!clean) return null
      if (clean.indexOf(',') > -1 && clean.indexOf('.') > -1) {
        clean = clean.replace(/\./g, '').replace(',', '.')
      } else if (clean.indexOf(',') > -1) {
        clean = clean.replace(',', '.')
      }
      const n = parseFloat(clean)
      return isNaN(n) ? null : n
    }

    const hoje = new Date().toISOString().slice(0, 10)
    let totalCapturados = 0

    // Catálogo dos portais monitorados
    const portais = [
      // Londrina (≥ 5.000 m²)
      {
        nome: 'Santamérica',
        cidade: 'Londrina',
        url: 'https://www.santamerica.com.br/comprar/Londrina/Terreno',
        tipo: 'santamerica',
      },
      {
        nome: 'Imobiliária Perez',
        cidade: 'Londrina',
        url: 'https://www.imobiliariaperez.com.br/venda/terrenos',
        tipo: 'perez',
      },
      {
        nome: 'Raul Fulgencio',
        cidade: 'Londrina',
        url: 'https://raulfulgencio.com.br/comprar/londrina-pr/terreno',
        tipo: 'raulfulgencio',
      },
      {
        nome: 'Imobiliária Veneza',
        cidade: 'Londrina',
        url: 'https://www.veneza.com.br/imoveis/terreno-londrina',
        tipo: 'casasoft',
      },
      {
        nome: 'Imobiliária Inglaterra',
        cidade: 'Londrina',
        url: 'https://www.imobiliariainglaterra.com.br/imoveis/a-venda/terreno',
        tipo: 'padrao',
      },
      {
        nome: 'Imobiliária R10',
        cidade: 'Londrina',
        url: 'https://imobiliariar10.com.br/imobiliaria/venda/imoveis',
        tipo: 'padrao',
      },
      {
        nome: 'Imobiliária Hope',
        cidade: 'Londrina',
        url: 'https://imobiliariahope.com.br/imoveis/venda/terreno',
        tipo: 'hope',
      },
      {
        nome: 'Imobiliária Mônaco',
        cidade: 'Londrina',
        url: 'https://www.imobiliariamonaco.com.br/imoveis/a-venda/terreno/londrina',
        tipo: 'padrao',
      },
      {
        nome: 'Imobiliária Atual',
        cidade: 'Londrina',
        url: 'https://www.imobiliariaatual.com.br/imoveis/terreno-venda-londrina',
        tipo: 'casasoft',
      },
      {
        nome: 'Aria Imóveis',
        cidade: 'Londrina',
        url: 'https://www.ariaimoveis.com.br/imoveis/a-venda/terreno/londrina',
        tipo: 'padrao',
      },
      {
        nome: 'Imobiliária Europa',
        cidade: 'Londrina',
        url: 'https://www.imobiliariaeuropa.com.br/imoveis/a-venda/terreno/londrina',
        tipo: 'padrao',
      },
      {
        nome: 'Imobiliária Avenida',
        cidade: 'Londrina',
        url: 'https://imobiliariaavenida.com.br/venda/terreno/londrina/',
        tipo: 'padrao',
      },
      {
        nome: 'Londrina Cred Imóveis',
        cidade: 'Londrina',
        url: 'https://londrinacred.com/imoveis/venda/terreno',
        tipo: 'padrao',
      },
      {
        nome: 'Imobiliária Senador',
        cidade: 'Londrina',
        url: 'https://www.imobiliariasenador.com.br/imoveis/a-venda/terreno/londrina',
        tipo: 'padrao',
      },
      {
        nome: 'Igapó Imobiliária',
        cidade: 'Londrina',
        url: 'https://igapoimobiliaria.com.br/imoveis/venda/terreno',
        tipo: 'padrao',
      },
      {
        nome: 'Irineu Pereira Imóveis',
        cidade: 'Londrina',
        url: 'https://irineupereiraimoveis.com.br/imoveis/venda/terreno',
        tipo: 'padrao',
      },
      {
        nome: 'PK Corretores',
        cidade: 'Londrina',
        url: 'https://www.pkcorretores.com.br/imoveis/a-venda/terreno/londrina',
        tipo: 'padrao',
      },
      {
        nome: 'Imobiliária Investimento',
        cidade: 'Londrina',
        url: 'https://imobiliariainvestimento.com.br/imoveis/venda/terreno',
        tipo: 'padrao',
      },
      {
        nome: 'Imob Conecta',
        cidade: 'Londrina',
        url: 'https://imobconecta.com.br/imoveis/venda/terreno/londrina',
        tipo: 'padrao',
      },
      {
        nome: 'GNI Imobiliária',
        cidade: 'Londrina',
        url: 'https://gniimobiliaria.com.br/imoveis/venda/terreno',
        tipo: 'padrao',
      },
      {
        nome: 'Pilartex Imóveis',
        cidade: 'Londrina',
        url: 'https://pilarteximoveis.com.br/imoveis/venda/terreno/londrina',
        tipo: 'padrao',
      },
      {
        nome: 'Multi Imóveis Londrina',
        cidade: 'Londrina',
        url: 'https://www.multiimoveislondrina.com/imoveis/a-venda/terreno',
        tipo: 'padrao',
      },
      {
        nome: '88 Imóveis',
        cidade: 'Londrina',
        url: 'https://www.88imoveis.com.br/imoveis/a-venda/terreno/londrina',
        tipo: 'padrao',
      },
      {
        nome: 'Dream Casa Londrina',
        cidade: 'Londrina',
        url: 'https://www.dreamcasa.com.br/venda/terreno/pr/londrina',
        tipo: 'padrao',
      },
      {
        nome: 'Catuai Imóveis',
        cidade: 'Londrina',
        url: 'https://www.catuaiimoveis.com.br/imoveis/a-venda/terreno/londrina',
        tipo: 'padrao',
      },
      {
        nome: 'Brluani Imobiliária',
        cidade: 'Londrina',
        url: 'https://brluaniimobiliaria.com.br/imoveis/venda/terreno',
        tipo: 'padrao',
      },
      {
        nome: 'Century 21 Class',
        cidade: 'Londrina',
        url: 'https://www.c21class.com.br/imoveis/a-venda/terreno/londrina',
        tipo: 'padrao',
      },
      {
        nome: 'Aurora Imobi',
        cidade: 'Londrina',
        url: 'https://www.auroraimobi.com.br/imoveis/a-venda/terreno/londrina',
        tipo: 'padrao',
      },
      {
        nome: 'DRS Imóveis',
        cidade: 'Londrina',
        url: 'https://drsimoveis.com.br/imoveis/venda/terreno',
        tipo: 'padrao',
      },
      {
        nome: 'CRV Imobiliária',
        cidade: 'Londrina',
        url: 'https://www.crvimobiliaria.com.br/imoveis/a-venda/terreno/londrina',
        tipo: 'padrao',
      },
      {
        nome: 'GMX Imobiliária',
        cidade: 'Londrina',
        url: 'https://www.gmximobiliaria.com.br/imoveis/a-venda/terreno/londrina',
        tipo: 'padrao',
      },
      {
        nome: 'TY Imóveis',
        cidade: 'Londrina',
        url: 'https://tyimoveis.com.br/imoveis/venda/terreno',
        tipo: 'padrao',
      },
      {
        nome: 'Sub100 Imóveis Londrina',
        cidade: 'Londrina',
        url: 'https://sub100.com.br/imoveis/venda/terreno/londrina-pr/area-total-1000-a-50001m2/pagina-1/ordem-mais-relevantes/0.9321901487304233',
        tipo: 'sub100',
      },
      {
        nome: 'Santângelo Imóveis',
        cidade: 'Londrina',
        url: 'https://santangeloimoveis.com.br/',
        tipo: 'padrao',
      },

      // Maringá (≥ 3.500 m²)
      {
        nome: 'Sub100 Imóveis',
        cidade: 'Maringá',
        url: 'https://sub100.com.br/imoveis/venda/terreno/maringa-pr/pagina-1/ordem-data-de-cadastro/0.0940500248321745',
        tipo: 'sub100',
      },
      {
        nome: 'Imoblist Maringá',
        cidade: 'Maringá',
        url: 'https://imoblist.com.br/comprar/todos/maringa-parana/todos/area_minima-3500/o=minprice',
        tipo: 'padrao',
      },
      {
        nome: 'Pedro Granado Imóveis',
        cidade: 'Maringá',
        url: 'https://www.pedrogranado.com.br/comprar/Maringa/Terreno',
        tipo: 'padrao',
      },
      {
        nome: 'Opção Imóveis',
        cidade: 'Maringá',
        url: 'https://opcaoimoveis.com.br/buscar/venda/terreno/maringa-pr-brasil',
        tipo: 'padrao',
      },
      {
        nome: 'Silvio Iwata',
        cidade: 'Maringá',
        url: 'https://www.silvioiwata.com.br/venda/pr/maringa/terreno',
        urlsAlternativas: [
          'https://www.silvioiwata.com.br/venda/terrenos-comerciais/pr/maringa',
          'https://www.silvioiwata.com.br/venda/terrenos-residenciais/pr/maringa',
          'https://www.silvioiwata.com.br/venda/terreno-em-condominio/pr/maringa',
        ],
        tipo: 'silvioiwata',
      },
      {
        nome: 'Morada do Sol Imóveis',
        cidade: 'Maringá',
        url: 'https://www.imoradadosol.com.br/imoveis/a-venda/terreno/maringa',
        tipo: 'padrao',
      },
      {
        nome: 'Sândalo Imóveis',
        cidade: 'Maringá',
        url: 'https://www.sandaloimoveis.com.br/imoveis/terreno-maringa',
        tipo: 'casasoft',
      },
      {
        nome: 'Madeira Imobiliária',
        cidade: 'Maringá',
        url: 'https://madeiraimobiliaria.com.br/imoveis/venda/terreno/maringa',
        tipo: 'padrao',
      },
      {
        nome: 'Granado Imóveis',
        cidade: 'Maringá',
        url: 'https://www.granadoimoveis.com.br/imoveis/a-venda/terreno/maringa',
        tipo: 'padrao',
      },
      {
        nome: 'Corretora Noeli Imóveis',
        cidade: 'Maringá',
        url: 'https://imoveiscorretoranoeli.com.br/imoveis/venda/terreno',
        tipo: 'padrao',
      },
      {
        nome: 'Imobiliária Herval',
        cidade: 'Maringá',
        url: 'https://www.imobiliariaherval.com.br/imoveis/a-venda/terreno/maringa',
        tipo: 'padrao',
      },
      {
        nome: 'Ideal Imóveis Maringá',
        cidade: 'Maringá',
        url: 'https://idealimoveismga.com.br/imoveis/venda/terreno',
        tipo: 'padrao',
      },
      {
        nome: 'Beltrame Imóveis',
        cidade: 'Maringá',
        url: 'https://www.beltrameimoveis.com.br/imoveis/a-venda/terreno/maringa',
        tipo: 'padrao',
      },
      {
        nome: 'Ingaville Imóveis',
        cidade: 'Maringá',
        url: 'https://www.ingaville.com.br/imoveis/a-venda/terreno/maringa',
        tipo: 'padrao',
      },
      {
        nome: 'Murakami Imóveis',
        cidade: 'Maringá',
        url: 'http://murakamiimoveis.com.br/imoveis/venda/terreno',
        tipo: 'padrao',
      },
      {
        nome: 'Sandri Imóveis',
        cidade: 'Maringá',
        url: 'https://www.sandri.com.br/imoveis/a-venda/terreno/maringa',
        tipo: 'padrao',
      },
      {
        nome: 'Lelo Imóveis',
        cidade: 'Maringá',
        url: 'https://www.leloimoveis.com.br/imoveis/a-venda/terreno/maringa',
        tipo: 'padrao',
      },
      {
        nome: 'Massaru Imóveis',
        cidade: 'Maringá',
        url: 'https://massaruimoveis.com.br/imoveis/venda/terreno',
        tipo: 'padrao',
      },
      {
        nome: 'Haraki Imóveis',
        cidade: 'Maringá',
        url: 'https://harakiimoveis.com.br/imoveis/venda/terreno',
        tipo: 'padrao',
      },
      {
        nome: 'Grupo Nobre Maringá',
        cidade: 'Maringá',
        url: 'https://www.gruponobremaringa.com.br/imoveis/a-venda/terreno',
        tipo: 'padrao',
      },
      {
        nome: 'Bellakaza Imóveis',
        cidade: 'Maringá',
        url: 'https://bellakaza.com.br/imoveis/venda/terreno',
        tipo: 'padrao',
      },
      {
        nome: 'Gabriel Imóveis',
        cidade: 'Maringá',
        url: 'https://gabrielimoveis.com.br/imoveis/venda/terreno',
        tipo: 'padrao',
      },
      {
        nome: 'Irene Messias Imóveis',
        cidade: 'Maringá',
        url: 'https://irenemessiasimoveis.com.br/imoveis/venda/terreno',
        tipo: 'padrao',
      },
      {
        nome: 'Helaino Imóveis',
        cidade: 'Maringá',
        url: 'https://helainoimoveis.com.br/imoveis/venda/terreno',
        tipo: 'padrao',
      },
      {
        nome: 'Porto Seguro Maringá',
        cidade: 'Maringá',
        url: 'https://imobiliariaportoseguromga.com.br/imoveis/venda/terreno',
        tipo: 'padrao',
      },
      {
        nome: 'Dubai Imóveis Maringá',
        cidade: 'Maringá',
        url: 'https://www.dubaiimoveismaringa.com.br/imoveis/a-venda/terreno/maringa',
        tipo: 'padrao',
      },
      {
        nome: 'Bonny Imóveis',
        cidade: 'Maringá',
        url: 'https://bonnyimoveis.com.br/imoveis/venda/terreno',
        tipo: 'padrao',
      },
      {
        nome: 'Casa Ingá Imóveis',
        cidade: 'Maringá',
        url: 'https://casainga.com.br/imoveis/venda/terreno',
        tipo: 'padrao',
      },
      {
        nome: 'Patrimônio Imóveis Prontos',
        cidade: 'Maringá',
        url: 'https://www.patrimonioimoveisprontos.com.br/imoveis/a-venda/terreno/maringa',
        tipo: 'padrao',
      },
      {
        nome: 'Shimizu Imóveis',
        cidade: 'Maringá',
        url: 'https://www.shimizuimoveis.com.br/imoveis/a-venda/terreno/maringa',
        tipo: 'padrao',
      },
      {
        nome: 'Proposta Imóveis',
        cidade: 'Maringá',
        url: 'https://propostaimoveis.com.br/imoveis/venda/terreno',
        tipo: 'padrao',
      },
      {
        nome: 'Barak Imóveis',
        cidade: 'Maringá',
        url: 'https://www.barakimoveis.com.br/imoveis/a-venda/terreno/maringa',
        tipo: 'padrao',
      },
      {
        nome: 'FG4 Imóveis',
        cidade: 'Maringá',
        url: 'https://fg4imoveis.com.br/imoveis/venda/terreno',
        tipo: 'padrao',
      },
      {
        nome: 'Guerra Imóveis',
        cidade: 'Maringá',
        url: 'https://www.guerraimoveis.com.br/imoveis/a-venda/terreno/maringa',
        tipo: 'padrao',
      },
      {
        nome: 'Lotus Construtora',
        cidade: 'Maringá',
        url: 'http://lotusconstrutora.com.br/empreendimentos/terrenos',
        tipo: 'padrao',
      },
      {
        nome: 'Construtora Cidade Verde',
        cidade: 'Maringá',
        url: 'https://construtoracidadeverde.com.br/imoveis/terrenos',
        tipo: 'padrao',
      },

      // ==================== ARAUCÁRIA (≥ 3.500 m²) ====================
      {
        nome: 'Pedro Granado Imóveis',
        cidade: 'Araucária',
        url: 'https://www.pedrogranado.com.br/comprar/Araucaria/Terreno',
        tipo: 'padrao',
      },
      {
        nome: 'Granado Imóveis',
        cidade: 'Araucária',
        url: 'https://www.granadoimoveis.com.br/imoveis/a-venda/terreno/araucaria',
        tipo: 'padrao',
      },
      {
        nome: 'Patrimônio Imóveis Prontos',
        cidade: 'Araucária',
        url: 'https://www.patrimonioimoveisprontos.com.br/imoveis/a-venda/terreno/araucaria',
        tipo: 'padrao',
      },
      {
        nome: 'Silvio Iwata',
        cidade: 'Araucária',
        url: 'https://www.silvioiwata.com.br/venda/pr/araucaria/terreno',
        tipo: 'silvioiwata',
      },
      {
        nome: 'Imobiliária São Paulo',
        cidade: 'Araucária',
        url: 'https://www.imobiliariasaopaulo.com.br/imoveis/venda/area/araucaria',
        tipo: 'padrao',
      },

      // ==================== MARIALVA (≥ 3.500 m²) ====================
      {
        nome: 'Pedro Granado Imóveis',
        cidade: 'Marialva',
        url: 'https://www.pedrogranado.com.br/comprar/Marialva/Terreno',
        tipo: 'padrao',
      },
      {
        nome: 'Granado Imóveis',
        cidade: 'Marialva',
        url: 'https://www.granadoimoveis.com.br/imoveis/a-venda/terreno/marialva',
        tipo: 'padrao',
      },
      {
        nome: 'Patrimônio Imóveis Prontos',
        cidade: 'Marialva',
        url: 'https://www.patrimonioimoveisprontos.com.br/imoveis/a-venda/terreno/marialva',
        tipo: 'padrao',
      },
      {
        nome: 'Silvio Iwata',
        cidade: 'Marialva',
        url: 'https://www.silvioiwata.com.br/venda/pr/marialva/terreno',
        urlsAlternativas: ['https://www.silvioiwata.com.br/imoveis/venda/terrenos/25-marialva-pr'],
        tipo: 'silvioiwata',
      },

      // ==================== ROLÂNDIA (≥ 5.000 m²) ====================
      {
        nome: 'Pedro Granado Imóveis',
        cidade: 'Rolândia',
        url: 'https://www.pedrogranado.com.br/comprar/Rolandia/Terreno',
        tipo: 'padrao',
      },
      {
        nome: 'Granado Imóveis',
        cidade: 'Rolândia',
        url: 'https://www.granadoimoveis.com.br/imoveis/a-venda/terreno/rolandia',
        tipo: 'padrao',
      },
      {
        nome: 'Patrimônio Imóveis Prontos',
        cidade: 'Rolândia',
        url: 'https://www.patrimonioimoveisprontos.com.br/imoveis/a-venda/terreno/rolandia',
        tipo: 'padrao',
      },
      {
        nome: 'Silvio Iwata',
        cidade: 'Rolândia',
        url: 'https://www.silvioiwata.com.br/venda/pr/rolandia/terreno',
        urlsAlternativas: ['https://www.silvioiwata.com.br/imoveis/venda/terrenos/55-rolandia-pr'],
        tipo: 'silvioiwata',
      },
      {
        nome: 'Imobiliária Rolândia',
        cidade: 'Rolândia',
        url: 'https://www.imobiliariarolandia.com.br/imoveis/a-venda/terreno',
        tipo: 'arbo',
      },
      {
        nome: 'Mendes & Conrado Imóveis',
        cidade: 'Maringá',
        url: 'https://mendeseconrado.com.br/imoveis/venda/terreno',
        tipo: 'padrao',
      },
      {
        nome: 'Martins Select Imóveis',
        cidade: 'Maringá',
        url: 'https://www.martinselectimoveis.com.br/imoveis/a-venda/terreno/maringa',
        tipo: 'padrao',
      },
      {
        nome: 'iClasse Imóveis',
        cidade: 'Maringá',
        url: 'https://iclasse.com.br/imoveis/venda/terreno',
        tipo: 'padrao',
      },
      {
        nome: 'Tarobá Imóveis',
        cidade: 'Maringá',
        url: 'https://tarobaimoveis.com.br/imoveis/venda/terreno',
        tipo: 'padrao',
      },
    ]

    // ==== PORTAIS TESTADOS E BLOQUEADOS/INVIÁVEIS (não adicionar sem reavaliar) ====
    // - mundolar.com.br (plataforma Kenlo): listagem renderizada via JS, sem HTML server-side -> inviável
    // - fazendaaberta.com.br: acessível, mas a busca mistura cidades de todo PR/SP (cidade não-confiável)
    // - gilmarimoveis.com.br (Marialva): WordPress acessível, porém sem URL de listagem de terrenos confirmada
    // - Portais grandes (Zap, VivaReal, OLX): bloqueio anti-robô (403/Cloudflare)

    // Heurística para verificar se a URL é de busca/listagem genérica ou suspeita
    const isUrlBuscaOuListagem = (urlStr, portalBaseUrl) => {
      if (!urlStr) return true
      let clean = String(urlStr).toLowerCase().trim()

      if (portalBaseUrl) {
        const cleanBase = String(portalBaseUrl).toLowerCase().replace(/\/+$/, '')
        if (clean === cleanBase || clean === cleanBase + '/') return true
      }

      // Parâmetros explícitos de busca paginada, ordenação e filtros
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

      // Se URL termina em diretório genérico de busca sem id/slug de imóvel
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

    // Resolução de URL final após redirecionamentos
    const resolverUrlFinal = (urlInicial) => {
      if (!urlInicial) return urlInicial
      try {
        const headRes = $http.send({
          url: urlInicial,
          method: 'HEAD',
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
            Accept: '*/*',
          },
          timeout: 4,
        })
        if (headRes.headers && headRes.headers['Location']) {
          let loc = headRes.headers['Location']
          if (Array.isArray(loc)) loc = loc[0]
          if (loc && typeof loc === 'string') {
            if (loc.startsWith('http')) return loc
            const u = new URL(urlInicial)
            return u.origin + (loc.startsWith('/') ? loc : '/' + loc)
          }
        }
      } catch (_) {}
      return urlInicial
    }

    const AREA_MINIMA_POR_CIDADE = {
      Maringá: 3500,
      Londrina: 5000,
      Marialva: 3500,
      Rolândia: 5000,
      Araucária: 3500,
    }

    const salvarTerreno = (titulo, preco, area, link, fonte, cidade, urlPortalOrigem) => {
      const areaMinima = AREA_MINIMA_POR_CIDADE[cidade] || 5000
      if (!area || area < areaMinima) return false

      const linkFinal = resolverUrlFinal(link)
      const suspeito = isUrlBuscaOuListagem(linkFinal, urlPortalOrigem)
      const motivoSuspeito = suspeito
        ? 'URL capturada tem padrão de página de busca ou listagem'
        : ''

      let recExistente = null
      if (linkFinal) {
        try {
          recExistente = $app.findFirstRecordByData(
            'terrenos_prospeccao',
            'link_anuncio',
            linkFinal,
          )
        } catch (_) {}
      }

      if (!recExistente && titulo) {
        try {
          recExistente = $app.findFirstRecordByData('terrenos_prospeccao', 'titulo', titulo)
        } catch (_) {}
      }

      if (!recExistente && area > 0 && cidade) {
        try {
          const areaMin = Math.round(area * 0.98 * 100) / 100
          const areaMax = Math.round(area * 1.02 * 100) / 100
          const candidatos = $app.findRecordsByFilter(
            'terrenos_prospeccao',
            `cidade = '${cidade}' && area_m2 >= ${areaMin} && area_m2 <= ${areaMax}`,
            '-created',
            5,
            0,
          )
          for (let c = 0; c < candidatos.length; c++) {
            const cand = candidatos[c]
            const candTitulo = (cand.getString('titulo') || '').toLowerCase().trim()
            const novoTitulo = (titulo || '').toLowerCase().trim()
            const candFonte = cand.getString('fonte') || ''

            if (
              candFonte === fonte ||
              candTitulo === novoTitulo ||
              (candTitulo &&
                novoTitulo &&
                (candTitulo.indexOf(novoTitulo) > -1 || novoTitulo.indexOf(candTitulo) > -1))
            ) {
              recExistente = cand
              break
            }
          }
        } catch (_) {}
      }

      if (recExistente) {
        // Proteção: anúncios cadastrados manualmente nunca são alterados pela rotina automática
        if ((recExistente.getString('origem_cadastro') || '') === 'manual') {
          return false
        }

        const linkAtual = recExistente.getString('link_anuncio') || ''
        const suspeitoAtual = recExistente.getBool('link_suspeito')

        if (!linkAtual || (suspeitoAtual && !suspeito)) {
          recExistente.set('link_anuncio', linkFinal)
          recExistente.set('link_suspeito', suspeito)
          recExistente.set('link_motivo_suspeito', motivoSuspeito)
          recExistente.set('data_captura', hoje)
          if (preco && (!recExistente.getInt('preco') || recExistente.getInt('preco') === 0)) {
            recExistente.set('preco', preco)
          }
          $app.save(recExistente)
        }
        return false
      }

      const rec = new Record(col)
      rec.set('titulo', titulo)
      rec.set('preco', preco)
      rec.set('area_m2', area)
      rec.set('cidade', cidade)
      rec.set('estado', 'PR')
      rec.set('link_anuncio', linkFinal)
      rec.set('fonte', fonte)
      rec.set('data_captura', hoje)
      rec.set('status', 'disponivel')
      rec.set('link_suspeito', suspeito)
      rec.set('origem_cadastro', 'automatico')
      if (suspeito) {
        rec.set('link_motivo_suspeito', motivoSuspeito)
      }
      $app.save(rec)
      totalCapturados++
      return true
    }

    for (let s = 0; s < portais.length; s++) {
      const p = portais[s]
      try {
        const isPortalLento =
          p.nome === 'Patrimônio Imóveis Prontos' || p.nome === 'Pedro Granado Imóveis'
        const timeoutSegundos = isPortalLento ? 60 : 10
        const maxTentativas = isPortalLento ? 2 : 1

        let res = null
        let ultimoErroReq = null

        for (let tentativa = 1; tentativa <= maxTentativas; tentativa++) {
          try {
            res = $http.send({
              url: p.url,
              method: 'GET',
              headers: {
                'User-Agent':
                  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
                Accept:
                  'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
              },
              timeout: timeoutSegundos,
            })
            if (res && res.statusCode >= 200 && res.statusCode < 300) {
              ultimoErroReq = null
              break
            }
          } catch (reqErr) {
            ultimoErroReq = reqErr
            if (tentativa < maxTentativas) {
              console.warn(
                'Timeout/falha na tentativa ' +
                  tentativa +
                  ' do portal ' +
                  p.nome +
                  '. Tentando novamente...',
              )
            }
          }
        }

        if (ultimoErroReq && !res) {
          throw ultimoErroReq
        }

        if (res.statusCode >= 200 && res.statusCode < 300 && res.raw) {
          const html = res.raw

          // 1. CasaSoft
          if (p.tipo === 'casasoft' || html.indexOf('casasoft') > -1) {
            const regex =
              /href="(\/imovel\/[^\s"<>]+)"[\s\S]*?([0-9.,]+)\s*m2\s*terreno[\s\S]*?(?:Compra:\s*R\$\s*([0-9.,]+)|R\$\s*([0-9.,]+))/gi
            let match
            while ((match = regex.exec(html)) !== null) {
              const urlBase = new URL(p.url).origin
              const link = match[1].startsWith('http') ? match[1] : urlBase + match[1]
              const area = parseNumberBR(match[2])
              const preco = parseNumberBR(match[3] || match[4])
              const titulo = 'Terreno com ' + match[2] + ' m² - ' + p.cidade + ' (' + p.nome + ')'
              salvarTerreno(titulo, preco, area, link, p.nome, p.cidade, p.url)
            }
          }

          // 2. Santamérica
          if (p.tipo === 'santamerica') {
            const cardRegex =
              /<h2[^>]*>([^<]+)<\/h2>[\s\S]*?href="([^"]+comprar\/Londrina\/Terreno[^"]+)"[\s\S]*?(?:R\$\s*([0-9.,]+))?[\s\S]*?([0-9.,]+)\s*m²/gi
            let match
            while ((match = cardRegex.exec(html)) !== null) {
              const titulo = match[1].trim()
              const link = match[2].startsWith('http')
                ? match[2]
                : 'https://www.santamerica.com.br' + match[2]
              const preco = parseNumberBR(match[3])
              const area = parseNumberBR(match[4])
              salvarTerreno(titulo, preco, area, link, p.nome, p.cidade, p.url)
            }
          }

          // 3. Perez
          if (p.tipo === 'perez') {
            const perezRegex =
              /href="(\/imovel\/terrenos-a-venda-[^"]+)"[\s\S]*?<strong[^>]*>([^<]+)<\/strong>[\s\S]*?R\$\s*([0-9.,]+)[\s\S]*?([0-9.,]+)\s*m²/gi
            let match
            while ((match = perezRegex.exec(html)) !== null) {
              const link = 'https://www.imobiliariaperez.com.br' + match[1]
              const titulo = match[2].trim()
              const preco = parseNumberBR(match[3])
              const area = parseNumberBR(match[4])
              salvarTerreno(titulo, preco, area, link, p.nome, p.cidade, p.url)
            }
          }

          // 3b. Parser Silvio Iwata (site KeySpot: cards com /imovel/..., título, preço R$ e área em m²)
          if (p.tipo === 'silvioiwata') {
            const urlBaseIw = new URL(p.url).origin
            const reHrefIw =
              /(?:href|action)="((?:https?:\/\/(?:www\.)?silvioiwata\.com\.br)?\/imovel\/[^"\s<>]+)"/gi
            const posIw = []
            let mHrefIw
            while ((mHrefIw = reHrefIw.exec(html)) !== null) {
              posIw.push({
                link: mHrefIw[1],
                ini: mHrefIw.index,
                fim: mHrefIw.index + mHrefIw[0].length,
              })
            }
            const vistosIw = {}
            for (let i = 0; i < posIw.length; i++) {
              let rawLink = posIw[i].link.replace(/&amp;/g, '&')
              const linkIw = rawLink.startsWith('http')
                ? rawLink
                : urlBaseIw + (rawLink.startsWith('/') ? rawLink : '/' + rawLink)

              // Normaliza / deduplica por link limpo sem query string
              const linkSemQuery = linkIw.split('?')[0].split('#')[0]
              if (vistosIw[linkSemQuery]) continue
              vistosIw[linkSemQuery] = true

              // Trecho do card: inspeciona janela ao redor do link (1500 chars antes e até o próximo href ou +4000 chars)
              const iniCard = Math.max(0, posIw[i].ini - 1500)
              const fimCard =
                i + 1 < posIw.length ? posIw[i + 1].ini : Math.min(html.length, posIw[i].fim + 4000)
              const trecho = html.slice(iniCard, fimCard)

              let tituloIw = ''
              // Procura títulos nos headings h1-h4
              const mHIw = trecho.match(/<h[1-4][^>]*>([\s\S]{5,200}?)<\/h[1-4]>/i)
              if (mHIw) {
                tituloIw = mHIw[1]
                  .replace(/<[^>]+>/g, ' ')
                  .replace(/\s+/g, ' ')
                  .trim()
              }
              // Alternativa: título no alt ou title da foto principal do card
              if (!tituloIw) {
                const mAlt = trecho.match(/(?:alt|title)="([^"]*(?:Terreno|Lote|Área)[^"]*)"/i)
                if (mAlt && mAlt[1].length > 8) {
                  tituloIw = mAlt[1].replace(/\s+/g, ' ').trim()
                }
              }
              // Alternativa: extrai do slug do link /imovel/{slug}-cod-{cod}
              if (!tituloIw) {
                const mSlug = linkSemQuery.match(/\/imovel\/([a-z0-9-]+)(?:-cod-([0-9a-z]+))?/i)
                if (mSlug && mSlug[1]) {
                  const slugLimpo = mSlug[1]
                    .replace(/-cod-.*$/, '')
                    .replace(/-/g, ' ')
                    .trim()
                  if (slugLimpo.length > 5) {
                    tituloIw =
                      slugLimpo.charAt(0).toUpperCase() + slugLimpo.slice(1) + ' - Silvio Iwata'
                  }
                }
              }
              if (!tituloIw) tituloIw = 'Terreno à venda em ' + p.cidade + ' - Silvio Iwata'

              // Extrai código/Ref para enriquecer título se não presente
              const mCod =
                linkSemQuery.match(/-cod-([0-9a-zA-Z]+)/i) ||
                trecho.match(/C[oó]d\.?\s*([0-9a-zA-Z]+)/i) ||
                trecho.match(/Ref\.?\s*:?\s*([0-9a-zA-Z]+)/i)
              if (mCod && mCod[1] && tituloIw.indexOf(mCod[1]) === -1) {
                tituloIw += ' (Cód. ' + mCod[1] + ')'
              }

              const mPrecoIw = trecho.match(/R\$\s*([0-9][0-9.,]+)/)
              const precoIw = mPrecoIw ? parseNumberBR(mPrecoIw[1]) : null

              const mAreaIw =
                trecho.match(/([0-9][0-9.,]*)\s*m[²2]/i) ||
                trecho.match(/([0-9][0-9.,]*)\s*metros\s*quadrados/i)
              const areaIw = mAreaIw ? parseNumberBR(mAreaIw[1]) : null

              salvarTerreno(tituloIw, precoIw, areaIw, linkSemQuery, p.nome, p.cidade, p.url)
            }
          }

          // 4. Hope
          if (p.tipo === 'hope') {
            const hopeRegex =
              /href="(https:\/\/imobiliariahope\.com\.br\/imovel\/terreno-[^"]+)"[\s\S]*?R\$\s*([0-9.,]+)[\s\S]*?([0-9.,]+)\s*m²/gi
            let match
            while ((match = hopeRegex.exec(html)) !== null) {
              const link = match[1]
              const preco = parseNumberBR(match[2])
              const area = parseNumberBR(match[3])
              const titulo = 'Terreno comercial à venda ' + area + ' m² - Hope'
              salvarTerreno(titulo, preco, area, link, p.nome, p.cidade, p.url)
            }
          }

          // 5b. Parser Arbo (Imobiliária Rolândia: cards com link /imovel/terreno/venda/{cidade}/pr/{bairro}/{codigo})
          if (p.tipo === 'arbo') {
            const urlBaseAr = new URL(p.url).origin
            const reHrefAr =
              /href="(\/imovel\/terreno\/venda\/([a-z0-9-]+)\/pr\/([a-z0-9-]+)\/([0-9a-z-]+))"/gi
            const vistosAr = {}
            let mAr
            while ((mAr = reHrefAr.exec(html)) !== null) {
              const rawLinkAr = mAr[1].replace(/&amp;/g, '&')
              const linkAr = urlBaseAr + rawLinkAr
              if (vistosAr[linkAr]) continue
              vistosAr[linkAr] = true

              // Só aceita anúncios da cidade monitorada do portal (slug presente no próprio link)
              const slugCidadeAr = mAr[2]
              const cidadeEsperada = p.cidade
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .toLowerCase()
              if (slugCidadeAr !== cidadeEsperada) continue

              // Trecho do card ao redor do link (1500 chars antes, 3000 depois)
              const iniCardAr = Math.max(0, mAr.index - 1500)
              const fimCardAr = Math.min(html.length, mAr.index + mAr[0].length + 3000)
              const trechoAr = html.slice(iniCardAr, fimCardAr)

              const mPrecoAr = trechoAr.match(/R\$\s*([0-9][0-9.,]+)/)
              const precoAr = mPrecoAr ? parseNumberBR(mPrecoAr[1]) : null

              const mAreaAr =
                trechoAr.match(/([0-9][0-9.,]*)\s*m[²2]/i) ||
                trechoAr.match(/([0-9][0-9.,]*)\s*metros\s*quadrados/i)
              const areaAr = mAreaAr ? parseNumberBR(mAreaAr[1]) : null

              const bairroAr = mAr[3].replace(/-/g, ' ').trim()
              const bairroFmtAr = bairroAr
                .split(' ')
                .map(function (w) {
                  return w ? w.charAt(0).toUpperCase() + w.slice(1) : w
                })
                .join(' ')
              const tituloAr =
                'Terreno à venda em ' + bairroFmtAr + ' - ' + p.cidade + ' (Cód. ' + mAr[4] + ')'

              salvarTerreno(tituloAr, precoAr, areaAr, linkAr, p.nome, p.cidade, p.url)
            }
          }

          // 5. Sub100
          if (p.tipo === 'sub100') {
            const sub100Regex =
              /href="(https:\/\/sub100\.com\.br\/imoveis\/[^"]+)"[\s\S]*?([0-9.,]+)\s*m²[\s\S]*?R\$\s*([0-9.,]+)/gi
            let match
            while ((match = sub100Regex.exec(html)) !== null) {
              const link = match[1]
              const area = parseNumberBR(match[2])
              const preco = parseNumberBR(match[3])
              const titulo = 'Terreno à venda ' + match[2] + ' m² - ' + p.cidade + ' (Sub100)'
              salvarTerreno(titulo, preco, area, link, p.nome, p.cidade, p.url)
            }
          }

          // 6. Genérico / Demais portais
          const genericRegex =
            /href="([^"]*(?:imovel|terreno|lote|venda)[^"]*)"[\s\S]{0,400}?([0-9]{1,3}(?:\.[0-9]{3})+(?:,[0-9]+)?|[0-9]{4,6})\s*m²[\s\S]{0,250}?(?:R\$\s*([0-9.,]+))?/gi
          let gMatch
          let gCount = 0
          while ((gMatch = genericRegex.exec(html)) !== null && gCount < 10) {
            let href = gMatch[1]
            if (!href.startsWith('http')) {
              const urlBase = new URL(p.url).origin
              href = urlBase + (href.startsWith('/') ? href : '/' + href)
            }
            // Ignora se o href capturado for uma página de busca/listagem e não um anúncio individual
            if (isUrlBuscaOuListagem(href, p.url)) {
              continue
            }
            gCount++
            const area = parseNumberBR(gMatch[2])
            const preco = parseNumberBR(gMatch[3])
            const titulo =
              'Terreno à venda ' +
              (gMatch[2] ? gMatch[2] + ' m²' : '') +
              ' em ' +
              p.cidade +
              ' - ' +
              p.nome
            salvarTerreno(titulo, preco, area, href, p.nome, p.cidade, p.url)
          }
        }
      } catch (siteErr) {
        console.warn('Erro ao raspar portal ' + p.nome + ': ' + siteErr)
      }
    }

    console.log('Prospecção diária concluída. Novos terrenos capturados: ' + totalCapturados)
  } catch (err) {
    console.error('Erro geral na rotina cron de prospecção: ' + err)
  }
})
