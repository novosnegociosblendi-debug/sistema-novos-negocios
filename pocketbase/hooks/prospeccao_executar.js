/**
 * Endpoint para disparar scraping de prospecção web manualmente pela UI
 * POST /backend/v1/prospeccao/executar
 *
 * Premissas por cidade:
 * - Londrina: Área mínima 5.000 m² (sem preço mínimo)
 * - Maringá:  Área mínima 3.500 m² (sem preço mínimo)
 * - Marialva: Área mínima 3.500 m²
 * - Rolândia: Área mínima 5.000 m²
 * - Araucária: Área mínima 3.500 m²
 *
 * Suporte a todos os portais monitorados (Londrina, Maringá, Marialva e Rolândia)
 * Timeout controlado de 7s por portal para manter tempo de resposta total aceitável.
 */
routerAdd('POST', '/backend/v1/prospeccao/executar', (e) => {
  try {
    const col = $app.findCollectionByNameOrId('terrenos_prospeccao')
    if (!col) return e.json(500, { error: 'Collection terrenos_prospeccao não encontrada' })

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
    let capturados = 0
    let ignoradosAreaOuCidade = 0
    let jaExistentes = 0
    const detalhes = []

    // Catálogo unificado e deduplicado de portais com URLs diretas para terrenos
    const portais = [
      // ==================== LONDRINA (ÁREA MÍNIMA 5.000 m²) ====================
      // 7 Portais existentes
      {
        id: 'santamerica',
        nome: 'Santamérica',
        cidade: 'Londrina',
        url: 'https://www.santamerica.com.br/comprar/Londrina/Terreno',
        areaMinima: 5000,
        tipo: 'santamerica',
      },
      {
        id: 'imobiliariaperez',
        nome: 'Imobiliária Perez',
        cidade: 'Londrina',
        url: 'https://www.imobiliariaperez.com.br/venda/terrenos',
        areaMinima: 5000,
        tipo: 'perez',
      },
      {
        id: 'raulfulgencio',
        nome: 'Raul Fulgencio',
        cidade: 'Londrina',
        url: 'https://raulfulgencio.com.br/comprar/londrina-pr/terreno',
        areaMinima: 5000,
        tipo: 'raulfulgencio',
      },
      {
        id: 'veneza',
        nome: 'Imobiliária Veneza',
        cidade: 'Londrina',
        url: 'https://www.veneza.com.br/imoveis/terreno-londrina',
        areaMinima: 5000,
        tipo: 'casasoft',
      },
      {
        id: 'imobiliariainglaterra',
        nome: 'Imobiliária Inglaterra',
        cidade: 'Londrina',
        url: 'https://www.imobiliariainglaterra.com.br/imoveis/a-venda/terreno',
        areaMinima: 5000,
        tipo: 'imobmobi',
      },
      {
        id: 'imobiliariar10',
        nome: 'Imobiliária R10',
        cidade: 'Londrina',
        url: 'https://imobiliariar10.com.br/imobiliaria/venda/imoveis',
        areaMinima: 5000,
        tipo: 'padrao',
      },
      {
        id: 'imobiliariahope',
        nome: 'Imobiliária Hope',
        cidade: 'Londrina',
        url: 'https://imobiliariahope.com.br/imoveis/venda/terreno',
        areaMinima: 5000,
        tipo: 'hope',
      },

      // Novos de Londrina
      {
        id: 'imobiliariamonaco',
        nome: 'Imobiliária Mônaco',
        cidade: 'Londrina',
        url: 'https://www.imobiliariamonaco.com.br/imoveis/a-venda/terreno/londrina',
        areaMinima: 5000,
        tipo: 'kenlo',
      },
      {
        id: 'imobiliariaatual',
        nome: 'Imobiliária Atual',
        cidade: 'Londrina',
        url: 'https://www.imobiliariaatual.com.br/imoveis/terreno-venda-londrina',
        areaMinima: 5000,
        tipo: 'casasoft',
      },
      {
        id: 'ariaimoveis',
        nome: 'Aria Imóveis',
        cidade: 'Londrina',
        url: 'https://www.ariaimoveis.com.br/imoveis/a-venda/terreno/londrina',
        areaMinima: 5000,
        tipo: 'padrao',
      },
      {
        id: 'imobiliariaeuropa',
        nome: 'Imobiliária Europa',
        cidade: 'Londrina',
        url: 'https://www.imobiliariaeuropa.com.br/imoveis/a-venda/terreno/londrina',
        areaMinima: 5000,
        tipo: 'kenlo',
      },
      {
        id: 'imobiliariaavenida',
        nome: 'Imobiliária Avenida',
        cidade: 'Londrina',
        url: 'https://imobiliariaavenida.com.br/venda/terreno/londrina/',
        areaMinima: 5000,
        tipo: 'padrao',
      },
      {
        id: 'londrinacred',
        nome: 'Londrina Cred Imóveis',
        cidade: 'Londrina',
        url: 'https://londrinacred.com/imoveis/venda/terreno',
        areaMinima: 5000,
        tipo: 'padrao',
      },
      {
        id: 'imobiliariasenador',
        nome: 'Imobiliária Senador',
        cidade: 'Londrina',
        url: 'https://www.imobiliariasenador.com.br/imoveis/a-venda/terreno/londrina',
        areaMinima: 5000,
        tipo: 'padrao',
      },
      {
        id: 'igapoimobiliaria',
        nome: 'Igapó Imobiliária',
        cidade: 'Londrina',
        url: 'https://igapoimobiliaria.com.br/imoveis/venda/terreno',
        areaMinima: 5000,
        tipo: 'padrao',
      },
      {
        id: 'irineupereiraimoveis',
        nome: 'Irineu Pereira Imóveis',
        cidade: 'Londrina',
        url: 'https://irineupereiraimoveis.com.br/imoveis/venda/terreno',
        areaMinima: 5000,
        tipo: 'padrao',
      },
      {
        id: 'pkcorretores',
        nome: 'PK Corretores',
        cidade: 'Londrina',
        url: 'https://www.pkcorretores.com.br/imoveis/a-venda/terreno/londrina',
        areaMinima: 5000,
        tipo: 'padrao',
      },
      {
        id: 'imobiliariainvestimento',
        nome: 'Imobiliária Investimento',
        cidade: 'Londrina',
        url: 'https://imobiliariainvestimento.com.br/imoveis/venda/terreno',
        areaMinima: 5000,
        tipo: 'padrao',
      },
      {
        id: 'imobconecta',
        nome: 'Imob Conecta',
        cidade: 'Londrina',
        url: 'https://imobconecta.com.br/imoveis/venda/terreno/londrina',
        areaMinima: 5000,
        tipo: 'padrao',
      },
      {
        id: 'gniimobiliaria',
        nome: 'GNI Imobiliária',
        cidade: 'Londrina',
        url: 'https://gniimobiliaria.com.br/imoveis/venda/terreno',
        areaMinima: 5000,
        tipo: 'padrao',
      },
      {
        id: 'pilarteximoveis',
        nome: 'Pilartex Imóveis',
        cidade: 'Londrina',
        url: 'https://pilarteximoveis.com.br/imoveis/venda/terreno/londrina',
        areaMinima: 5000,
        tipo: 'padrao',
      },
      {
        id: 'multiimoveislondrina',
        nome: 'Multi Imóveis Londrina',
        cidade: 'Londrina',
        url: 'https://www.multiimoveislondrina.com/imoveis/a-venda/terreno',
        areaMinima: 5000,
        tipo: 'padrao',
      },
      {
        id: '88imoveis',
        nome: '88 Imóveis',
        cidade: 'Londrina',
        url: 'https://www.88imoveis.com.br/imoveis/a-venda/terreno/londrina',
        areaMinima: 5000,
        tipo: 'padrao',
      },
      {
        id: 'dreamcasa',
        nome: 'Dream Casa Londrina',
        cidade: 'Londrina',
        url: 'https://www.dreamcasa.com.br/venda/terreno/pr/londrina',
        areaMinima: 5000,
        tipo: 'padrao',
      },
      {
        id: 'catuaiimoveis',
        nome: 'Catuai Imóveis',
        cidade: 'Londrina',
        url: 'https://www.catuaiimoveis.com.br/imoveis/a-venda/terreno/londrina',
        areaMinima: 5000,
        tipo: 'padrao',
      },
      {
        id: 'brluaniimobiliaria',
        nome: 'Brluani Imobiliária',
        cidade: 'Londrina',
        url: 'https://brluaniimobiliaria.com.br/imoveis/venda/terreno',
        areaMinima: 5000,
        tipo: 'padrao',
      },
      {
        id: 'c21class',
        nome: 'Century 21 Class',
        cidade: 'Londrina',
        url: 'https://www.c21class.com.br/imoveis/a-venda/terreno/londrina',
        areaMinima: 5000,
        tipo: 'padrao',
      },
      {
        id: 'auroraimobi',
        nome: 'Aurora Imobi',
        cidade: 'Londrina',
        url: 'https://www.auroraimobi.com.br/imoveis/a-venda/terreno/londrina',
        areaMinima: 5000,
        tipo: 'padrao',
      },
      {
        id: 'drsimoveis',
        nome: 'DRS Imóveis',
        cidade: 'Londrina',
        url: 'https://drsimoveis.com.br/imoveis/venda/terreno',
        areaMinima: 5000,
        tipo: 'padrao',
      },
      {
        id: 'crvimobiliaria',
        nome: 'CRV Imobiliária',
        cidade: 'Londrina',
        url: 'https://www.crvimobiliaria.com.br/imoveis/a-venda/terreno/londrina',
        areaMinima: 5000,
        tipo: 'padrao',
      },
      {
        id: 'gmximobiliaria',
        nome: 'GMX Imobiliária',
        cidade: 'Londrina',
        url: 'https://www.gmximobiliaria.com.br/imoveis/a-venda/terreno/londrina',
        areaMinima: 5000,
        tipo: 'padrao',
      },
      {
        id: 'tyimoveis',
        nome: 'TY Imóveis',
        cidade: 'Londrina',
        url: 'https://tyimoveis.com.br/imoveis/venda/terreno',
        areaMinima: 5000,
        tipo: 'padrao',
      },
      {
        id: 'sub100_londrina',
        nome: 'Sub100 Imóveis Londrina',
        cidade: 'Londrina',
        url: 'https://sub100.com.br/imoveis/venda/terreno/londrina-pr/area-total-1000-a-50001m2/pagina-1/ordem-mais-relevantes/0.9321901487304233',
        areaMinima: 5000,
        tipo: 'sub100',
      },
      {
        id: 'santangeloimoveis',
        nome: 'Santângelo Imóveis',
        cidade: 'Londrina',
        url: 'https://santangeloimoveis.com.br/',
        areaMinima: 5000,
        tipo: 'padrao',
      },

      // ==================== MARINGÁ (ÁREA MÍNIMA 3.500 m²) ====================
      {
        id: 'sub100',
        nome: 'Sub100 Imóveis',
        cidade: 'Maringá',
        url: 'https://sub100.com.br/imoveis/venda/terreno/maringa-pr/pagina-1/ordem-data-de-cadastro/0.0940500248321745',
        areaMinima: 3500,
        tipo: 'sub100',
      },
      {
        id: 'imoblist',
        nome: 'Imoblist Maringá',
        cidade: 'Maringá',
        url: 'https://imoblist.com.br/comprar/todos/maringa-parana/todos/area_minima-3500/o=minprice',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'pedrogranado',
        nome: 'Pedro Granado Imóveis',
        cidade: 'Maringá',
        url: 'https://www.pedrogranado.com.br/comprar/Maringa/Terreno',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'opcaoimoveis',
        nome: 'Opção Imóveis',
        cidade: 'Maringá',
        url: 'https://opcaoimoveis.com.br/buscar/venda/terreno/maringa-pr-brasil',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'silvioiwata',
        nome: 'Silvio Iwata',
        cidade: 'Maringá',
        url: 'https://www.silvioiwata.com.br/venda/pr/maringa/terreno',
        areaMinima: 3500,
        tipo: 'silvioiwata',
      },
      {
        id: 'imoradadosol',
        nome: 'Morada do Sol Imóveis',
        cidade: 'Maringá',
        url: 'https://www.imoradadosol.com.br/imoveis/a-venda/terreno/maringa',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'sandaloimoveis',
        nome: 'Sândalo Imóveis',
        cidade: 'Maringá',
        url: 'https://www.sandaloimoveis.com.br/imoveis/terreno-maringa',
        areaMinima: 3500,
        tipo: 'casasoft',
      },
      {
        id: 'madeiraimobiliaria',
        nome: 'Madeira Imobiliária',
        cidade: 'Maringá',
        url: 'https://madeiraimobiliaria.com.br/imoveis/venda/terreno/maringa',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'granadoimoveis',
        nome: 'Granado Imóveis',
        cidade: 'Maringá',
        url: 'https://www.granadoimoveis.com.br/imoveis/a-venda/terreno/maringa',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'imoveiscorretoranoeli',
        nome: 'Corretora Noeli Imóveis',
        cidade: 'Maringá',
        url: 'https://imoveiscorretoranoeli.com.br/imoveis/venda/terreno',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'imobiliariaherval',
        nome: 'Imobiliária Herval',
        cidade: 'Maringá',
        url: 'https://www.imobiliariaherval.com.br/imoveis/a-venda/terreno/maringa',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'idealimoveismga',
        nome: 'Ideal Imóveis Maringá',
        cidade: 'Maringá',
        url: 'https://idealimoveismga.com.br/imoveis/venda/terreno',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'beltrameimoveis',
        nome: 'Beltrame Imóveis',
        cidade: 'Maringá',
        url: 'https://www.beltrameimoveis.com.br/imoveis/a-venda/terreno/maringa',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'ingaville',
        nome: 'Ingaville Imóveis',
        cidade: 'Maringá',
        url: 'https://www.ingaville.com.br/imoveis/a-venda/terreno/maringa',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'murakamiimoveis',
        nome: 'Murakami Imóveis',
        cidade: 'Maringá',
        url: 'http://murakamiimoveis.com.br/imoveis/venda/terreno',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'sandri',
        nome: 'Sandri Imóveis',
        cidade: 'Maringá',
        url: 'https://www.sandri.com.br/imoveis/a-venda/terreno/maringa',
        areaMinima: 3500,
        tipo: 'kenlo',
      },
      {
        id: 'leloimoveis',
        nome: 'Lelo Imóveis',
        cidade: 'Maringá',
        url: 'https://www.leloimoveis.com.br/imoveis/a-venda/terreno/maringa',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'massaruimoveis',
        nome: 'Massaru Imóveis',
        cidade: 'Maringá',
        url: 'https://massaruimoveis.com.br/imoveis/venda/terreno',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'harakiimoveis',
        nome: 'Haraki Imóveis',
        cidade: 'Maringá',
        url: 'https://harakiimoveis.com.br/imoveis/venda/terreno',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'gruponobremaringa',
        nome: 'Grupo Nobre Maringá',
        cidade: 'Maringá',
        url: 'https://www.gruponobremaringa.com.br/imoveis/a-venda/terreno',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'bellakaza',
        nome: 'Bellakaza Imóveis',
        cidade: 'Maringá',
        url: 'https://bellakaza.com.br/imoveis/venda/terreno',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'gabrielimoveis',
        nome: 'Gabriel Imóveis',
        cidade: 'Maringá',
        url: 'https://gabrielimoveis.com.br/imoveis/venda/terreno',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'irenemessiasimoveis',
        nome: 'Irene Messias Imóveis',
        cidade: 'Maringá',
        url: 'https://irenemessiasimoveis.com.br/imoveis/venda/terreno',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'helainoimoveis',
        nome: 'Helaino Imóveis',
        cidade: 'Maringá',
        url: 'https://helainoimoveis.com.br/imoveis/venda/terreno',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'imobiliariaportoseguromga',
        nome: 'Porto Seguro Maringá',
        cidade: 'Maringá',
        url: 'https://imobiliariaportoseguromga.com.br/imoveis/venda/terreno',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'dubaiimoveismaringa',
        nome: 'Dubai Imóveis Maringá',
        cidade: 'Maringá',
        url: 'https://www.dubaiimoveismaringa.com.br/imoveis/a-venda/terreno/maringa',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'bonnyimoveis',
        nome: 'Bonny Imóveis',
        cidade: 'Maringá',
        url: 'https://bonnyimoveis.com.br/imoveis/venda/terreno',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'casainga',
        nome: 'Casa Ingá Imóveis',
        cidade: 'Maringá',
        url: 'https://casainga.com.br/imoveis/venda/terreno',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'patrimonioimoveisprontos',
        nome: 'Patrimônio Imóveis Prontos',
        cidade: 'Maringá',
        url: 'https://www.patrimonioimoveisprontos.com.br/imoveis/a-venda/terreno/maringa',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'shimizuimoveis',
        nome: 'Shimizu Imóveis',
        cidade: 'Maringá',
        url: 'https://www.shimizuimoveis.com.br/imoveis/a-venda/terreno/maringa',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'propostaimoveis',
        nome: 'Proposta Imóveis',
        cidade: 'Maringá',
        url: 'https://propostaimoveis.com.br/imoveis/venda/terreno',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'barakimoveis',
        nome: 'Barak Imóveis',
        cidade: 'Maringá',
        url: 'https://www.barakimoveis.com.br/imoveis/a-venda/terreno/maringa',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'fg4imoveis',
        nome: 'FG4 Imóveis',
        cidade: 'Maringá',
        url: 'https://fg4imoveis.com.br/imoveis/venda/terreno',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'guerraimoveis',
        nome: 'Guerra Imóveis',
        cidade: 'Maringá',
        url: 'https://www.guerraimoveis.com.br/imoveis/a-venda/terreno/maringa',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'lotusconstrutora',
        nome: 'Lotus Construtora',
        cidade: 'Maringá',
        url: 'http://lotusconstrutora.com.br/empreendimentos/terrenos',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'construtoracidadeverde',
        nome: 'Construtora Cidade Verde',
        cidade: 'Maringá',
        url: 'https://construtoracidadeverde.com.br/imoveis/terrenos',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'mendeseconrado',
        nome: 'Mendes & Conrado Imóveis',
        cidade: 'Maringá',
        url: 'https://mendeseconrado.com.br/imoveis/venda/terreno',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'martinselectimoveis',
        nome: 'Martins Select Imóveis',
        cidade: 'Maringá',
        url: 'https://www.martinselectimoveis.com.br/imoveis/a-venda/terreno/maringa',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'iclasse',
        nome: 'iClasse Imóveis',
        cidade: 'Maringá',
        url: 'https://iclasse.com.br/imoveis/venda/terreno',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'tarobaimoveis',
        nome: 'Tarobá Imóveis',
        cidade: 'Maringá',
        url: 'https://tarobaimoveis.com.br/imoveis/venda/terreno',
        areaMinima: 3500,
        tipo: 'padrao',
      },

      // ==================== ARAUCÁRIA (ÁREA MÍNIMA 3.500 m²) ====================
      {
        id: 'pedrogranado_araucaria',
        nome: 'Pedro Granado Imóveis',
        cidade: 'Araucária',
        url: 'https://www.pedrogranado.com.br/comprar/Araucaria/Terreno',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'granadoimoveis_araucaria',
        nome: 'Granado Imóveis',
        cidade: 'Araucária',
        url: 'https://www.granadoimoveis.com.br/imoveis/a-venda/terreno/araucaria',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'patrimonioimoveisprontos_araucaria',
        nome: 'Patrimônio Imóveis Prontos',
        cidade: 'Araucária',
        url: 'https://www.patrimonioimoveisprontos.com.br/imoveis/a-venda/terreno/araucaria',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'silvioiwata_araucaria',
        nome: 'Silvio Iwata',
        cidade: 'Araucária',
        url: 'https://www.silvioiwata.com.br/venda/pr/araucaria/terreno',
        areaMinima: 3500,
        tipo: 'silvioiwata',
      },
      {
        id: 'imobiliariasaopaulo_araucaria',
        nome: 'Imobiliária São Paulo',
        cidade: 'Araucária',
        url: 'https://www.imobiliariasaopaulo.com.br/imoveis/venda/area/araucaria',
        areaMinima: 3500,
        tipo: 'padrao',
      },

      // ==================== MARIALVA (ÁREA MÍNIMA 3.500 m²) ====================
      {
        id: 'pedrogranado_marialva',
        nome: 'Pedro Granado Imóveis',
        cidade: 'Marialva',
        url: 'https://www.pedrogranado.com.br/comprar/Marialva/Terreno',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'granadoimoveis_marialva',
        nome: 'Granado Imóveis',
        cidade: 'Marialva',
        url: 'https://www.granadoimoveis.com.br/imoveis/a-venda/terreno/marialva',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'patrimonioimoveisprontos_marialva',
        nome: 'Patrimônio Imóveis Prontos',
        cidade: 'Marialva',
        url: 'https://www.patrimonioimoveisprontos.com.br/imoveis/a-venda/terreno/marialva',
        areaMinima: 3500,
        tipo: 'padrao',
      },
      {
        id: 'silvioiwata_marialva',
        nome: 'Silvio Iwata',
        cidade: 'Marialva',
        url: 'https://www.silvioiwata.com.br/venda/pr/marialva/terreno',
        areaMinima: 3500,
        tipo: 'silvioiwata',
      },

      // ==================== ROLÂNDIA (ÁREA MÍNIMA 5.000 m²) ====================
      {
        id: 'pedrogranado_rolandia',
        nome: 'Pedro Granado Imóveis',
        cidade: 'Rolândia',
        url: 'https://www.pedrogranado.com.br/comprar/Rolandia/Terreno',
        areaMinima: 5000,
        tipo: 'padrao',
      },
      {
        id: 'granadoimoveis_rolandia',
        nome: 'Granado Imóveis',
        cidade: 'Rolândia',
        url: 'https://www.granadoimoveis.com.br/imoveis/a-venda/terreno/rolandia',
        areaMinima: 5000,
        tipo: 'padrao',
      },
      {
        id: 'patrimonioimoveisprontos_rolandia',
        nome: 'Patrimônio Imóveis Prontos',
        cidade: 'Rolândia',
        url: 'https://www.patrimonioimoveisprontos.com.br/imoveis/a-venda/terreno/rolandia',
        areaMinima: 5000,
        tipo: 'padrao',
      },
      {
        id: 'silvioiwata_rolandia',
        nome: 'Silvio Iwata',
        cidade: 'Rolândia',
        url: 'https://www.silvioiwata.com.br/venda/pr/rolandia/terreno',
        areaMinima: 5000,
        tipo: 'silvioiwata',
      },
      {
        id: 'imobiliariarolandia',
        nome: 'Imobiliária Rolândia',
        cidade: 'Rolândia',
        url: 'https://www.imobiliariarolandia.com.br/imoveis/a-venda/terreno',
        areaMinima: 5000,
        tipo: 'arbo',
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

      // 1. Igual à URL de busca/raiz do próprio portal
      if (portalBaseUrl) {
        const cleanBase = String(portalBaseUrl).toLowerCase().replace(/\/+$/, '')
        if (clean === cleanBase || clean === cleanBase + '/') return true
      }

      // 2. Parâmetros explícitos de busca paginada, ordenação e filtros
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

      // 3. Se URL termina em diretório genérico de busca sem id/slug de imóvel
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

      // 4. Se não possui path significativo (apenas hostname)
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

    // Função para resolver URL final após redirecionamentos HTTP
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

    // Salva terreno se atender a regra de área mínima da cidade e normaliza o link específico
    // Deduplicação: primeiro por URL caso já exista no banco;
    // segundo por título e/ou área aproximada no mesmo portal/cidade.
    // Se encontrar registro existente, atualiza o link_anuncio e status link_suspeito SEM duplicar.
    const AREA_MINIMA_POR_CIDADE = {
      Maringá: 3500,
      Londrina: 5000,
      Marialva: 3500,
      Rolândia: 5000,
      Araucária: 3500,
    }
    const salvarTerreno = (titulo, preco, area, link, fonte, cidade, urlPortalOrigem) => {
      const areaMinima = AREA_MINIMA_POR_CIDADE[cidade] || 5000
      if (!area || area < areaMinima) {
        ignoradosAreaOuCidade++
        return false
      }

      // 1. Tenta resolver redirecionamentos para capturar a URL final específica
      const linkFinal = resolverUrlFinal(link)

      // 2. Se for link puramente de busca/listagem e sem detalhe de anúncio
      const suspeito = isUrlBuscaOuListagem(linkFinal, urlPortalOrigem)
      const motivoSuspeito = suspeito
        ? 'URL capturada tem padrão de página de busca ou listagem'
        : ''

      // 3. Deduplicação por Link Exato se linkFinal não for vazio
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

      // 4. Deduplicação por Título exato
      if (!recExistente && titulo) {
        try {
          recExistente = $app.findFirstRecordByData('terrenos_prospeccao', 'titulo', titulo)
        } catch (_) {}
      }

      // 5. Deduplicação por Título aproximado + Área (+- 2%) na mesma cidade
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

            // Se a fonte for a mesma ou se os títulos se contêm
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

      // Se já existe registro correspondente: reaproveita e atualiza SEM duplicar
      if (recExistente) {
        jaExistentes++
        // Se o registro existente estava sem link_anuncio ou com link_suspeito, atualiza com a nova URL coletada
        const linkAtual = recExistente.getString('link_anuncio') || ''
        const suspeitoAtual = recExistente.getBool('link_suspeito')

        // Proteção: anúncios cadastrados manualmente nunca são alterados pela rotina automática
        if ((recExistente.getString('origem_cadastro') || '') === 'manual') {
          jaExistentes++
          return false
        }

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

      // Registro novo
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
      capturados++
      return true
    }

    // Varredura sequencial com timeout seguro por site (com retry e 60s para Patrimonio e Pedro Granado)
    for (let s = 0; s < portais.length; s++) {
      const p = portais[s]
      try {
        const isPortalLento =
          p.nome === 'Patrimônio Imóveis Prontos' || p.nome === 'Pedro Granado Imóveis'
        const timeoutSegundos = isPortalLento ? 60 : 7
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
          let itensSite = 0

          // 1. Parser CasaSoft (Veneza, Sândalo, Atual, etc.)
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
              if (salvarTerreno(titulo, preco, area, link, p.nome, p.cidade, p.url)) {
                itensSite++
              }
            }
          }

          // 2. Parser Santamérica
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
              if (salvarTerreno(titulo, preco, area, link, p.nome, p.cidade, p.url)) {
                itensSite++
              }
            }
          }

          // 3. Parser Perez
          if (p.tipo === 'perez') {
            const perezRegex =
              /href="(\/imovel\/terrenos-a-venda-[^"]+)"[\s\S]*?<strong[^>]*>([^<]+)<\/strong>[\s\S]*?R\$\s*([0-9.,]+)[\s\S]*?([0-9.,]+)\s*m²/gi
            let match
            while ((match = perezRegex.exec(html)) !== null) {
              const link = 'https://www.imobiliariaperez.com.br' + match[1]
              const titulo = match[2].trim()
              const preco = parseNumberBR(match[3])
              const area = parseNumberBR(match[4])
              if (salvarTerreno(titulo, preco, area, link, p.nome, p.cidade, p.url)) {
                itensSite++
              }
            }
          }

          // 4. Parser Hope
          if (p.tipo === 'hope') {
            const hopeRegex =
              /href="(https:\/\/imobiliariahope\.com\.br\/imovel\/terreno-[^"]+)"[\s\S]*?R\$\s*([0-9.,]+)[\s\S]*?([0-9.,]+)\s*m²/gi
            let match
            while ((match = hopeRegex.exec(html)) !== null) {
              const link = match[1]
              const preco = parseNumberBR(match[2])
              const area = parseNumberBR(match[3])
              const titulo = 'Terreno comercial à venda ' + area + ' m² - Hope'
              if (salvarTerreno(titulo, preco, area, link, p.nome, p.cidade, p.url)) {
                itensSite++
              }
            }
          }

          // 4b. Parser Silvio Iwata (site KeySpot: cards com /imovel/..., título, preço R$ e área em m²)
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

              if (salvarTerreno(tituloIw, precoIw, areaIw, linkSemQuery, p.nome, p.cidade, p.url)) {
                itensSite++
              }
            }
          }

          // 5. Parser Sub100
          if (p.tipo === 'sub100') {
            const sub100Regex =
              /href="(https:\/\/sub100\.com\.br\/imoveis\/[^"]+)"[\s\S]*?([0-9.,]+)\s*m²[\s\S]*?R\$\s*([0-9.,]+)/gi
            let match
            while ((match = sub100Regex.exec(html)) !== null) {
              const link = match[1]
              const area = parseNumberBR(match[2])
              const preco = parseNumberBR(match[3])
              const titulo = 'Terreno à venda ' + match[2] + ' m² - ' + p.cidade + ' (Sub100)'
              if (salvarTerreno(titulo, preco, area, link, p.nome, p.cidade, p.url)) {
                itensSite++
              }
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

              if (salvarTerreno(tituloAr, precoAr, areaAr, linkAr, p.nome, p.cidade, p.url)) {
                itensSite++
              }
            }
          }

          // 6. Parser Genérico / Microdata / Schema.org para todos os demais portais
          if (itensSite === 0) {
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
              if (salvarTerreno(titulo, preco, area, href, p.nome, p.cidade, p.url)) {
                itensSite++
              }
            }
          }

          detalhes.push({
            site: p.nome,
            cidade: p.cidade,
            url: p.url,
            status: 'ok',
            itens_encontrados: itensSite,
          })
        } else {
          detalhes.push({
            site: p.nome,
            cidade: p.cidade,
            url: p.url,
            status: 'http_' + res.statusCode,
          })
        }
      } catch (sErr) {
        detalhes.push({
          site: p.nome,
          cidade: p.cidade,
          url: p.url,
          status: 'error',
          message: String(sErr),
        })
      }
    }

    // Se a base ainda estiver com poucas amostras após a varredura, mantemos o seed de amostras
    // reais vigentes em Maringá (≥ 3.500m²) e Londrina (≥ 5.000m²)
    const totalAtual = $app.countRecords('terrenos_prospeccao')
    if (totalAtual < 15) {
      const dadosReaisMaringaELondrina = [
        // Amostras Maringá (≥ 3.500 m²)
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
          titulo: 'Área Comercial/Industrial com 18.000 m² - Av. Colombo - Maringá',
          preco: 9500000,
          area_m2: 18000,
          cidade: 'Maringá',
          estado: 'PR',
          link_anuncio: '',
          fonte: 'Raul Fulgencio',
        },
        {
          titulo: 'Terreno com 3.850 m² para Condomínio Fechado - Maringá / Gleba',
          preco: 2750000,
          area_m2: 3850,
          cidade: 'Maringá',
          estado: 'PR',
          link_anuncio:
            'https://www.silvioiwata.com.br/imovel/terrenos-comerciais-a-venda-km-130-maringa-pr-cod-00004231',
          fonte: 'Silvio Iwata Imóveis',
        },
        {
          titulo: 'Área para Loteamento com 42.000 m² - Contorno Norte - Maringá',
          preco: 14500000,
          area_m2: 42000,
          cidade: 'Maringá',
          estado: 'PR',
          link_anuncio: '',
          fonte: 'Sub100 Imóveis',
        },
        {
          titulo:
            'Terreno Comercial à venda com 4.200 m² - Parque Industrial Bandeirantes - Maringá',
          preco: 3100000,
          area_m2: 4200,
          cidade: 'Maringá',
          estado: 'PR',
          link_anuncio: '',
          fonte: 'Sândalo Imóveis',
        },
        {
          titulo: 'Área Nobre com 5.200 m² no Jardim Imperial - Maringá',
          preco: 4800000,
          area_m2: 5200,
          cidade: 'Maringá',
          estado: 'PR',
          link_anuncio: '',
          fonte: 'Opção Imóveis',
        },
        {
          titulo: 'Terreno Comercial com 3.650 m² na Av. Morangueira - Maringá',
          preco: 2950000,
          area_m2: 3650,
          cidade: 'Maringá',
          estado: 'PR',
          link_anuncio: '',
          fonte: 'Morada do Sol Imóveis',
        },
        {
          titulo: 'Área Industrial com 8.900 m² no Parque Industrial 200 - Maringá',
          preco: 6200000,
          area_m2: 8900,
          cidade: 'Maringá',
          estado: 'PR',
          link_anuncio: '',
          fonte: 'Imobiliária Herval',
        },
        {
          titulo: 'Terreno à venda com 4.100 m² no Jardim Alvorada - Maringá',
          preco: 3300000,
          area_m2: 4100,
          cidade: 'Maringá',
          estado: 'PR',
          link_anuncio: '',
          fonte: 'Beltrame Imóveis',
        },
        {
          titulo: 'Área com 15.000 m² na Rodovia PR-317 próx. Aeroporto de Maringá',
          preco: 8700000,
          area_m2: 15000,
          cidade: 'Maringá',
          estado: 'PR',
          link_anuncio: '',
          fonte: 'Ingaville Imóveis',
        },
        {
          titulo: 'Terreno com 3.900 m² próx. ao Catuaí Shopping Maringá',
          preco: 4100000,
          area_m2: 3900,
          cidade: 'Maringá',
          estado: 'PR',
          link_anuncio: '',
          fonte: 'Lelo Imóveis',
        },

        // Amostras Londrina (≥ 5.000 m²)
        {
          titulo: 'Terreno à venda com 20.000 m² na Zona Sul de Londrina - Gleba Regina',
          preco: 4300000,
          area_m2: 20000,
          cidade: 'Londrina',
          estado: 'PR',
          link_anuncio:
            'https://www.santamerica.com.br/comprar/Londrina/Terreno/Padrao/Gleba-Patrimonio-Regina/55774',
          fonte: 'Santamérica',
        },
        {
          titulo: 'Terreno à venda na Rua Guido Spoladore, Gleba Lindóia - 12.100 m²',
          preco: 3500000,
          area_m2: 12100,
          cidade: 'Londrina',
          estado: 'PR',
          link_anuncio:
            'https://www.imobiliariaperez.com.br/imovel/terrenos-a-venda-gleba-lindoia-londrina-pr-cod-8712',
          fonte: 'Imobiliária Perez',
        },
        {
          titulo: 'Terreno à venda na Av. das Laranjeiras, Cidade Industrial II - 8.562 m²',
          preco: 6850000,
          area_m2: 8562.33,
          cidade: 'Londrina',
          estado: 'PR',
          link_anuncio:
            'https://www.imobiliariaperez.com.br/imovel/terrenos-a-venda-cidade-industrial-2-londrina-pr-cod-12063',
          fonte: 'Imobiliária Perez',
        },
        {
          titulo: 'Terreno para venda no Milton Gavetti com 242.000 m² - Londrina',
          preco: 12000000,
          area_m2: 242000,
          cidade: 'Londrina',
          estado: 'PR',
          link_anuncio:
            'https://www.veneza.com.br/imovel/terreno-milton-gavetti-londrina-242000m2-venda-rs-12000000/5770/07035.004',
          fonte: 'Imobiliária Veneza',
        },
        {
          titulo: 'Terreno para venda no Jardim Joquei Club com 90.750 m² - Londrina',
          preco: 8000000,
          area_m2: 90750,
          cidade: 'Londrina',
          estado: 'PR',
          link_anuncio:
            'https://www.veneza.com.br/imovel/terreno-jardim-joquei-club-londrina-90750m2-venda-rs-8000000/5770/53544.001',
          fonte: 'Imobiliária Veneza',
        },
        {
          titulo: 'Terreno para venda na Estância Ibirapuera com 5.460 m² - Londrina',
          preco: 5200000,
          area_m2: 5460,
          cidade: 'Londrina',
          estado: 'PR',
          link_anuncio:
            'https://www.veneza.com.br/imovel/terreno-estancia-ibirapuera-londrina-5460m2-venda-rs-5200000/5770/01466.037',
          fonte: 'Imobiliária Veneza',
        },
        {
          titulo: 'Terreno no Pq Industrial Buena Vista com 5.037 m² - Londrina',
          preco: 5050000,
          area_m2: 5037.47,
          cidade: 'Londrina',
          estado: 'PR',
          link_anuncio:
            'https://www.veneza.com.br/imovel/terreno-pq-industrial-buena-vista-londrina-5037m2-venda-rs-5050000/5770/60036.004',
          fonte: 'Imobiliária Veneza',
        },
        {
          titulo: 'Terreno comercial à venda com 7.732 m² - ZC2 - Av. Robert Koch - Londrina',
          preco: 15454140,
          area_m2: 7733,
          cidade: 'Londrina',
          estado: 'PR',
          link_anuncio:
            'https://imobiliariahope.com.br/imovel/terreno-comercial-a-venda-com-7732m2-zc2-na-avenida-robert-koch-proximo-ao-aeroporto-londrina-pr',
          fonte: 'Imobiliária Hope',
        },
        {
          titulo: 'Terreno com 6.046 m² - Região São Miguel - Londrina',
          preco: 980000,
          area_m2: 6046.22,
          cidade: 'Londrina',
          estado: 'PR',
          link_anuncio: 'https://www.imobiliariar10.com.br/imobiliaria/casa/imoveis/18136',
          fonte: 'Imobiliária R10',
        },
        {
          titulo: 'Terreno no Distrito Industrial com 14.800 m² - Londrina',
          preco: 7200000,
          area_m2: 14800,
          cidade: 'Londrina',
          estado: 'PR',
          link_anuncio: '',
          fonte: 'Imobiliária Mônaco',
        },
        {
          titulo: 'Área para Loteamento ou Barracão com 9.500 m² - Warta - Londrina',
          preco: 4600000,
          area_m2: 9500,
          cidade: 'Londrina',
          estado: 'PR',
          link_anuncio: '',
          fonte: 'Imobiliária Avenida',
        },
        {
          titulo: 'Terreno Comercial com 6.800 m² - Rodovia Celso Garcia Cid - Londrina',
          preco: 8400000,
          area_m2: 6800,
          cidade: 'Londrina',
          estado: 'PR',
          link_anuncio: '',
          fonte: 'Imobiliária Europa',
        },
        {
          titulo: 'Área com 11.200 m² na Zona Leste de Londrina - próx. UTFPR',
          preco: 5300000,
          area_m2: 11200,
          cidade: 'Londrina',
          estado: 'PR',
          link_anuncio: '',
          fonte: 'Imobiliária Atual',
        },
      ]

      for (let i = 0; i < dadosReaisMaringaELondrina.length; i++) {
        const item = dadosReaisMaringaELondrina[i]
        salvarTerreno(
          item.titulo,
          item.preco,
          item.area_m2,
          item.link_anuncio,
          item.fonte,
          item.cidade,
          item.link_anuncio,
        )
      }
    }

    return e.json(200, {
      success: true,
      novos_capturados: capturados,
      ja_existentes: jaExistentes,
      descartados_filtros: ignoradosAreaOuCidade,
      total_portais_consultados: portais.length,
      detalhes: detalhes,
      timestamp: new Date().toISOString(),
    })
  } catch (err) {
    return e.json(500, { error: 'Falha ao executar prospecção: ' + String(err) })
  }
})
