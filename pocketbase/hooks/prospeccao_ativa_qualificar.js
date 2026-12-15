/**
 * Hook disparado após atualizar ou criar registro em 'terrenos_prospeccao_ativa'.
 * REGRA AUTOMÁTICA DE QUALIFICAÇÃO:
 * Quando um card for movido para a coluna "Qualificado" (ou terreno_qualificado = 'Sim' e fase = 'Qualificado'),
 * o sistema cria/atualiza o terreno no Pipeline principal ('terrenos') DIRETO na coluna "Qualificado"
 * (mantendo os dados de qualificação e origem_lead = 'Prospecção Ativa').
 *
 * REGRA SEM DUPLICIDADE:
 * Se o registro já possui promovido_pipeline_id ou já foi vinculado a um terreno do Pipeline,
 * reaproveita e atualiza o card existente no Pipeline.
 */
onRecordAfterUpdateSuccess((e) => {
  try {
    const record = e.record
    if (!record) return e.next()

    const faseNova = record.getString('fase')
    if (faseNova !== 'Qualificado') {
      return e.next()
    }

    const colTerrenos = $app.findCollectionByNameOrId('terrenos')
    if (!colTerrenos) {
      return e.next()
    }

    const jaPromovidoId = record.getString('promovido_pipeline_id')

    // Helper para extrair dados
    const titulo = record.getString('titulo') || 'Terreno Qualificado - Prospecção Ativa'
    const parceiroNome =
      record.getString('parceiro_2_nome') ||
      record.getString('parceiro_1_nome') ||
      record.getString('nome_completo') ||
      'Prospecção Ativa'
    const parceiroCel =
      record.getString('parceiro_2_celular') ||
      record.getString('parceiro_1_celular') ||
      record.getString('telefone') ||
      ''
    const empresa = record.getString('empresa') || ''
    const email = record.getString('email') || ''
    const municipio = record.getString('municipio') || 'Londrina'
    const endereco = record.getString('endereco') || ''
    const bairro = record.getString('bairro') || ''
    const area = record.getFloat('area_total_m2') || record.getFloat('area_m2') || 0
    const preco = record.getFloat('valor_terreno') || 0
    const linkAnuncio = record.getString('link_anuncio') || ''

    const qtdUnidades = record.getString('quantidade_unidades') || ''
    const entorno = record.getString('entorno_terreno') || ''
    const docCompleta = record.getString('documentacao_completa') || 'Sim'
    const docObs = record.getString('documentacao_observacoes') || ''
    const viab = record.getString('viabilidade') || ''
    const terrQualificado = record.getString('terreno_qualificado') || 'Sim'
    const obsTerreno = record.getString('observacoes_terreno') || ''

    let numUh = 0
    if (qtdUnidades) {
      const matchUh = qtdUnidades.match(/\d+/)
      if (matchUh) numUh = parseInt(matchUh[0], 10)
    }

    let enderecoCompleto = endereco
    if (!enderecoCompleto) {
      enderecoCompleto = municipio + ' - PR'
    } else if (!enderecoCompleto.toLowerCase().includes(municipio.toLowerCase())) {
      enderecoCompleto = enderecoCompleto + ', ' + municipio + ' - PR'
    }

    // 2. Determina fase compatível com a collection 'terrenos' (ex: "Qualificação" ou "Qualificado")
    const faseField = colTerrenos.fields.getByName('fase')
    const valoresFase = (faseField && faseField.values) || []
    const faseAlvo = valoresFase.includes('Qualificado')
      ? 'Qualificado'
      : valoresFase.includes('Qualificação')
        ? 'Qualificação'
        : 'Pré-Qualificação'

    // Helper para atualizar registro existente no Pipeline e sincronizar vínculo
    const atualizarTerrenoExistente = (terrExistente) => {
      terrExistente.set('fase', faseAlvo)
      terrExistente.set('qualificacao_resultado', 'Pré-Qualificado')
      terrExistente.set('terreno_qualificado', terrQualificado)
      terrExistente.set('reciclado', false)
      terrExistente.set('descartado_definitivo', false)

      if (entorno) terrExistente.set('entorno', entorno)
      if (docCompleta) terrExistente.set('documentacao_completa', docCompleta)
      if (viab) terrExistente.set('viabilidade_previa', viab)
      if (numUh > 0) terrExistente.set('num_uh', numUh)
      if (obsTerreno || docObs) {
        const obsAntiga = terrExistente.getString('observacao') || ''
        const novaObs = [obsAntiga, obsTerreno, docObs ? 'Doc: ' + docObs : '']
          .filter(Boolean)
          .join('\n')
        terrExistente.set('observacao', novaObs)
      }

      if (record.getBool('passou_reciclagem')) {
        terrExistente.set('passou_reciclagem', true)
        const ciclo = Math.max(
          record.getInt('ciclo_reciclagem') || 0,
          terrExistente.getInt('ciclo_reciclagem') || 0,
        )
        terrExistente.set('ciclo_reciclagem', ciclo > 0 ? ciclo : 1)
        const hist = record.get('historico_reciclagem')
        if (hist) terrExistente.set('historico_reciclagem', hist)
        const recEm = record.getString('recuperado_em')
        if (recEm) terrExistente.set('recuperado_em', recEm)
        const recMotivo = record.getString('recuperado_motivo')
        if (recMotivo) terrExistente.set('recuperado_motivo', recMotivo)
      }

      $app.save(terrExistente)

      // Se o card da Prospecção Ativa ainda não tiver o vínculo preenchido, vincula agora
      if (record.getString('promovido_pipeline_id') !== terrExistente.id) {
        record.set('promovido_pipeline_id', terrExistente.id)
        if (!record.getString('promovido_pipeline_em')) {
          record.set('promovido_pipeline_em', new Date().toISOString().slice(0, 10))
        }
        $app.save(record)
      }
    }

    // 1. Se já promovido por ID
    if (jaPromovidoId) {
      try {
        const terrVinculado = $app.findRecordById('terrenos', jaPromovidoId)
        if (terrVinculado) {
          atualizarTerrenoExistente(terrVinculado)
          return e.next()
        }
      } catch (errBusca) {
        console.warn('Terreno vinculado não encontrado no Pipeline por ID: ' + errBusca)
      }
    }

    // 1.1 Blindagem anti-duplicidade: verificar se já existe em 'terrenos' com origem_lead = 'Prospecção Ativa' e mesmo titulo
    try {
      const filtroExistente =
        "origem_lead = 'Prospecção Ativa' && titulo = '" + titulo.replace(/'/g, "\\'") + "'"
      const existentes = $app.findRecordsByFilter('terrenos', filtroExistente, 'created', 1, 0)
      if (existentes && existentes.length > 0) {
        const terrExistente = existentes[0]
        atualizarTerrenoExistente(terrExistente)
        return e.next()
      }
    } catch (errBuscaTitulo) {
      console.warn(
        'Erro ao verificar existência prévia de terreno no Pipeline por título: ' + errBuscaTitulo,
      )
    }

    // 2. Cria novo terreno no Pipeline na fase "Qualificação" (ou Qualificado se suportado)
    const novoTerreno = new Record(colTerrenos)
    novoTerreno.set('titulo', titulo)
    novoTerreno.set('fase', faseAlvo)
    novoTerreno.set('prioridade', 'Alta')
    novoTerreno.set('origem_lead', 'Prospecção Ativa')
    novoTerreno.set('corretor_nome', parceiroNome)
    novoTerreno.set('corretor_empresa', empresa)
    novoTerreno.set('corretor_email', email)
    novoTerreno.set('telefone', parceiroCel)
    novoTerreno.set('cidade', municipio)
    novoTerreno.set('estado', 'PR')
    novoTerreno.set('area_parana', true)
    novoTerreno.set('endereco', enderecoCompleto)

    if (area > 0) novoTerreno.set('area_m2', area)
    if (preco > 0) novoTerreno.set('preco', preco)

    novoTerreno.set('terreno_qualificado', terrQualificado)
    novoTerreno.set('qualificacao_resultado', 'Pré-Qualificado')
    if (entorno) novoTerreno.set('entorno', entorno)
    if (docCompleta) novoTerreno.set('documentacao_completa', docCompleta)
    if (viab) novoTerreno.set('viabilidade_previa', viab)
    if (numUh > 0) novoTerreno.set('num_uh', numUh)

    let desc = 'Terreno qualificado vindo da Prospecção Ativa.'
    if (linkAnuncio) desc += ' Link: ' + linkAnuncio
    if (bairro) desc += ' Bairro: ' + bairro
    novoTerreno.set('descricao', desc)

    const obsArray = ['Origem: Prospecção Ativa. Promovido para a coluna Qualificado no Pipeline.']
    if (obsTerreno) obsArray.push('Obs: ' + obsTerreno)
    if (docObs) obsArray.push('Documentação: ' + docObs)
    if (qtdUnidades) obsArray.push('Qtd unidades: ' + qtdUnidades)
    novoTerreno.set('observacao', obsArray.join('\n'))

    if (record.getBool('passou_reciclagem')) {
      novoTerreno.set('passou_reciclagem', true)
      novoTerreno.set('ciclo_reciclagem', record.getInt('ciclo_reciclagem') || 1)
      const hist = record.get('historico_reciclagem')
      if (hist) novoTerreno.set('historico_reciclagem', hist)
      const recEm = record.getString('recuperado_em')
      if (recEm) novoTerreno.set('recuperado_em', recEm)
      const recMotivo = record.getString('recuperado_motivo')
      if (recMotivo) novoTerreno.set('recuperado_motivo', recMotivo)
    }

    $app.save(novoTerreno)

    // Atualiza card de Prospecção Ativa vinculando o ID criado
    record.set('promovido_pipeline_id', novoTerreno.id)
    record.set('promovido_pipeline_em', new Date().toISOString().slice(0, 10))
    $app.save(record)

    try {
      const colHist = $app.findCollectionByNameOrId('historico_fases')
      if (colHist) {
        const hist = new Record(colHist)
        hist.set('terreno', novoTerreno.id)
        hist.set('fase_anterior', '')
        hist.set('fase_nova', faseAlvo)
        $app.save(hist)
      }
    } catch (_) {}
  } catch (err) {
    console.error('Erro no hook de qualificação automática da prospecção ativa: ' + err)
  }
  return e.next()
}, 'terrenos_prospeccao_ativa')

onRecordAfterCreateSuccess((e) => {
  try {
    const record = e.record
    if (!record) return e.next()

    const fase = record.getString('fase')
    if (fase !== 'Qualificado') return e.next()

    const colTerrenos = $app.findCollectionByNameOrId('terrenos')
    if (!colTerrenos) return e.next()

    const titulo = record.getString('titulo') || 'Terreno Qualificado - Prospecção Ativa'
    const terrQualificado = record.getString('terreno_qualificado') || 'Sim'

    const parceiroNome =
      record.getString('parceiro_2_nome') ||
      record.getString('parceiro_1_nome') ||
      record.getString('nome_completo') ||
      'Prospecção Ativa'
    const parceiroCel =
      record.getString('parceiro_2_celular') ||
      record.getString('parceiro_1_celular') ||
      record.getString('telefone') ||
      ''
    const empresa = record.getString('empresa') || ''
    const email = record.getString('email') || ''
    const municipio = record.getString('municipio') || 'Londrina'
    const endereco = record.getString('endereco') || ''
    const area = record.getFloat('area_total_m2') || record.getFloat('area_m2') || 0
    const preco = record.getFloat('valor_terreno') || 0
    const linkAnuncio = record.getString('link_anuncio') || ''

    const faseField = colTerrenos.fields.getByName('fase')
    const valoresFase = (faseField && faseField.values) || []
    const faseAlvo = valoresFase.includes('Qualificado')
      ? 'Qualificado'
      : valoresFase.includes('Qualificação')
        ? 'Qualificação'
        : 'Pré-Qualificação'

    const atualizarTerrenoExistenteCreate = (terrExistente) => {
      terrExistente.set('fase', faseAlvo)
      terrExistente.set('qualificacao_resultado', 'Pré-Qualificado')
      terrExistente.set('terreno_qualificado', terrQualificado)
      terrExistente.set('reciclado', false)
      terrExistente.set('descartado_definitivo', false)
      if (area > 0 && !terrExistente.getFloat('area_m2')) terrExistente.set('area_m2', area)
      if (preco > 0 && !terrExistente.getFloat('preco')) terrExistente.set('preco', preco)
      $app.save(terrExistente)

      if (record.getString('promovido_pipeline_id') !== terrExistente.id) {
        record.set('promovido_pipeline_id', terrExistente.id)
        if (!record.getString('promovido_pipeline_em')) {
          record.set('promovido_pipeline_em', new Date().toISOString().slice(0, 10))
        }
        $app.save(record)
      }
    }

    const jaPromovidoId = record.getString('promovido_pipeline_id')
    if (jaPromovidoId) {
      try {
        const terrVinculado = $app.findRecordById('terrenos', jaPromovidoId)
        if (terrVinculado) {
          atualizarTerrenoExistenteCreate(terrVinculado)
          return e.next()
        }
      } catch (errBusca) {
        console.warn('Terreno vinculado não encontrado no Pipeline por ID (create): ' + errBusca)
      }
    }

    // Blindagem anti-duplicidade em create: verificar se já existe em 'terrenos' com origem_lead = 'Prospecção Ativa' e mesmo titulo
    try {
      const filtroExistente =
        "origem_lead = 'Prospecção Ativa' && titulo = '" + titulo.replace(/'/g, "\\'") + "'"
      const existentes = $app.findRecordsByFilter('terrenos', filtroExistente, 'created', 1, 0)
      if (existentes && existentes.length > 0) {
        const terrExistente = existentes[0]
        atualizarTerrenoExistenteCreate(terrExistente)
        return e.next()
      }
    } catch (errBuscaTitulo) {
      console.warn(
        'Erro ao verificar existência prévia de terreno no Pipeline por título (create): ' +
          errBuscaTitulo,
      )
    }

    const novoTerreno = new Record(colTerrenos)
    novoTerreno.set('titulo', titulo)
    novoTerreno.set('fase', faseAlvo)
    novoTerreno.set('prioridade', 'Alta')
    novoTerreno.set('origem_lead', 'Prospecção Ativa')
    novoTerreno.set('corretor_nome', parceiroNome)
    novoTerreno.set('corretor_empresa', empresa)
    novoTerreno.set('corretor_email', email)
    novoTerreno.set('telefone', parceiroCel)
    novoTerreno.set('cidade', municipio)
    novoTerreno.set('estado', 'PR')
    novoTerreno.set('area_parana', true)
    novoTerreno.set('endereco', endereco || municipio + ' - PR')

    if (area > 0) novoTerreno.set('area_m2', area)
    if (preco > 0) novoTerreno.set('preco', preco)

    novoTerreno.set('terreno_qualificado', terrQualificado)
    novoTerreno.set('qualificacao_resultado', 'Pré-Qualificado')
    let desc = 'Terreno qualificado vindo da Prospecção Ativa.'
    if (linkAnuncio) desc += ' Link: ' + linkAnuncio
    novoTerreno.set('descricao', desc)
    novoTerreno.set(
      'observacao',
      'Etiqueta: Prospecção Ativa. Promovido automaticamente da fase Qualificado da Prospecção Ativa.',
    )

    $app.save(novoTerreno)

    record.set('promovido_pipeline_id', novoTerreno.id)
    record.set('promovido_pipeline_em', new Date().toISOString().slice(0, 10))
    $app.save(record)
  } catch (err) {
    console.error('Erro no hook de criação qualificado: ' + err)
  }
  return e.next()
}, 'terrenos_prospeccao_ativa')
