/**
 * Rota dedicada para carga em lote do arquivo Excel anexado.
 * POST /backend/v1/importar-lote-terrenos
 * POST /backend/v1/executar-carga-arquivo
 */
routerAdd('GET', '/backend/v1/executar-carga-arquivo', (c) => {
  try {
    const total = $app.countRecords('terrenos')
    return c.json(200, { ok: true, totalTerrenos: total })
  } catch (err) {
    return c.json(500, { error: String(err) })
  }
})

routerAdd('POST', '/backend/v1/importar-lote-terrenos', (c) => {
  try {
    const rawBody = c.requestInfo().body
    const records = rawBody && rawBody.records
    const cleanBefore = Boolean(rawBody && rawBody.cleanBefore)

    if (cleanBefore) {
      // Limpa terrenos
      $app.db().newQuery('DELETE FROM terrenos').execute()
      // Opcional: limpa histórico de fases associado
      $app.db().newQuery('DELETE FROM historico_fases').execute()
    }

    const deduplicate = Boolean(rawBody && rawBody.deduplicate)

    if (!Array.isArray(records) || records.length === 0) {
      return c.json(200, {
        success: true,
        inserted: 0,
        totalInDb: $app.countRecords('terrenos'),
        message: cleanBefore ? 'Tabela limpa com sucesso' : 'Nenhum registro enviado',
      })
    }

    const mode = rawBody && rawBody.mode
    if (mode === 'sql') {
      let inserted = 0
      let skipped = 0
      const errors = []

      $app.runInTransaction((txApp) => {
        for (let i = 0; i < records.length; i++) {
          const data = records[i]
          try {
            if (deduplicate && data.titulo && data.fase) {
              const check = {}
              try {
                txApp
                  .db()
                  .newQuery('SELECT id FROM terrenos WHERE titulo = {:t} AND fase = {:f} LIMIT 1')
                  .bind({ t: data.titulo, f: data.fase })
                  .one(check)
                if (check && check.id) {
                  skipped++
                  continue
                }
              } catch (_) {}
            }

            const id = $security.randomString(15)
            const condicoesJson = Array.isArray(data.condicao_negociacao)
              ? JSON.stringify(data.condicao_negociacao)
              : data.condicao_negociacao
                ? JSON.stringify([data.condicao_negociacao])
                : '[]'

            txApp
              .db()
              .newQuery(`
              INSERT INTO terrenos (
                id, titulo, endereco, fase, prioridade, cidade, estado, area_parana,
                corretor_nome, corretor_empresa, corretor_email, telefone,
                area_m2, preco, origem_lead,
                condicao_negociacao, fase_origem_descarte, motivo_descarte,
                descartado_em, data_descarte, qualificacao_resultado,
                created, updated
              ) VALUES (
                {:id}, {:titulo}, {:endereco}, {:fase}, {:prioridade}, {:cidade}, {:estado}, {:area_parana},
                {:corretor_nome}, {:corretor_empresa}, {:corretor_email}, {:telefone},
                {:area_m2}, {:preco}, {:origem_lead},
                {:condicoes}, {:fase_origem_descarte}, {:motivo_descarte},
                {:descartado_em}, {:data_descarte}, {:qualificacao_resultado},
                COALESCE({:created}, datetime('now')), datetime('now')
              )
            `)
              .bind({
                id,
                titulo: data.titulo || '',
                endereco: data.endereco || '',
                fase: data.fase || 'Recebimento',
                prioridade: data.prioridade || 'Média',
                cidade: data.cidade || '',
                estado: data.estado || 'PR',
                area_parana: data.area_parana ? 1 : 0,
                corretor_nome: data.corretor_nome || '',
                corretor_empresa: data.corretor_empresa || '',
                corretor_email: data.corretor_email || '',
                telefone: data.telefone || '',
                area_m2: data.area_m2 !== undefined ? data.area_m2 : 0,
                preco: data.preco !== undefined ? data.preco : 0,
                origem_lead: data.origem_lead || 'Planilha Report',
                condicoes: condicoesJson,
                fase_origem_descarte: data.fase_origem_descarte || '',
                motivo_descarte: data.motivo_descarte || '',
                descartado_em: data.descartado_em || '',
                data_descarte: data.data_descarte || '',
                qualificacao_resultado: data.qualificacao_resultado || '',
                created: data.created || null,
              })
              .execute()

            inserted++
          } catch (err) {
            errors.push({
              index: i,
              titulo: data.titulo,
              error: err ? err.message : String(err),
            })
            if (errors.length >= 10) break
          }
        }
      })

      return c.json(200, {
        success: errors.length === 0,
        inserted,
        skipped,
        totalReceived: records.length,
        errorsCount: errors.length,
        errors,
        totalInDb: $app.countRecords('terrenos'),
      })
    }

    const colTerrenos = $app.findCollectionByNameOrId('terrenos')
    let inserted = 0
    let skipped = 0
    const errors = []

    for (let i = 0; i < records.length; i++) {
      const data = records[i]
      try {
        if (deduplicate && data.titulo && data.fase) {
          try {
            const existing = $app.findFirstRecordByFilter(
              'terrenos',
              'titulo = {:t} && fase = {:f}',
              { t: data.titulo, f: data.fase },
            )
            if (existing) {
              skipped++
              continue
            }
          } catch (_) {}
        }

        const rec = new Record(colTerrenos)
        for (const key of Object.keys(data)) {
          const val = data[key]
          if (val !== undefined && val !== null) {
            rec.set(key, val)
          }
        }
        $app.save(rec)
        inserted++
      } catch (err) {
        errors.push({
          index: i,
          titulo: data.titulo,
          error: err ? err.message : String(err),
        })
        if (errors.length >= 10) {
          break
        }
      }
    }

    return c.json(200, {
      success: errors.length === 0,
      inserted,
      skipped,
      totalReceived: records.length,
      errorsCount: errors.length,
      errors,
      totalInDb: $app.countRecords('terrenos'),
    })
  } catch (err) {
    return c.json(500, {
      success: false,
      error: err ? err.message : String(err),
    })
  }
})

routerAdd('POST', '/backend/v1/importar-lote-prospeccao-ativa', (c) => {
  try {
    const rawBody = c.requestInfo().body
    const records = rawBody && rawBody.records
    const cleanBefore = Boolean(rawBody && rawBody.cleanBefore)

    if (cleanBefore) {
      $app.db().newQuery('DELETE FROM terrenos_prospeccao_ativa').execute()
    }

    if (!Array.isArray(records) || records.length === 0) {
      return c.json(200, {
        success: true,
        inserted: 0,
        totalInDb: $app.countRecords('terrenos_prospeccao_ativa'),
        message: cleanBefore ? 'Tabela limpa com sucesso' : 'Nenhum registro enviado',
      })
    }

    let inserted = 0
    const errors = []

    $app.runInTransaction((txApp) => {
      for (let i = 0; i < records.length; i++) {
        const data = records[i]
        try {
          const id = $security.randomString(15)
          const etiquetasJson = Array.isArray(data.etiquetas)
            ? JSON.stringify(data.etiquetas)
            : data.etiquetas
              ? JSON.stringify([data.etiquetas])
              : '[]'

          txApp
            .db()
            .newQuery(`
            INSERT INTO terrenos_prospeccao_ativa (
              id, titulo, fase, fase_anterior,
              nome_completo, empresa, email, telefone,
              parceiro_1_nome, parceiro_1_celular,
              municipio, endereco, area_total_m2,
              valor_terreno, valor_m2,
              parceiro_1_data_envio, parceiro_1_data_limite_retorno,
              parceiro_1_retornou, parceiro_1_data_retorno,
              terreno_qualificado, motivo_descarte, motivo_descarte_detalhe,
              observacoes, descartado_definitivo, descartado_em,
              etiquetas,
              created, updated
            ) VALUES (
              {:id}, {:titulo}, {:fase}, {:fase_anterior},
              {:nome_completo}, {:empresa}, {:email}, {:telefone},
              {:parceiro_1_nome}, {:parceiro_1_celular},
              {:municipio}, {:endereco}, {:area_total_m2},
              {:valor_terreno}, {:valor_m2},
              {:parceiro_1_data_envio}, {:parceiro_1_data_limite_retorno},
              {:parceiro_1_retornou}, {:parceiro_1_data_retorno},
              {:terreno_qualificado}, {:motivo_descarte}, {:motivo_descarte_detalhe},
              {:observacoes}, {:descartado_definitivo}, {:descartado_em},
              {:etiquetas},
              COALESCE({:created}, datetime('now')), datetime('now')
            )
          `)
            .bind({
              id,
              titulo: data.titulo || '',
              fase: data.fase || 'Terreno Mapeado',
              fase_anterior: data.fase_anterior || '',
              nome_completo: data.nome_completo || '',
              empresa: data.empresa || '',
              email: data.email || '',
              telefone: data.telefone || '',
              parceiro_1_nome: data.parceiro_1_nome || data.nome_completo || '',
              parceiro_1_celular: data.parceiro_1_celular || data.telefone || '',
              municipio: data.municipio || '',
              endereco: data.endereco || '',
              area_total_m2:
                data.area_total_m2 !== undefined && data.area_total_m2 !== null
                  ? data.area_total_m2
                  : 0,
              valor_terreno:
                data.valor_terreno !== undefined && data.valor_terreno !== null
                  ? data.valor_terreno
                  : 0,
              valor_m2: data.valor_m2 !== undefined && data.valor_m2 !== null ? data.valor_m2 : 0,
              parceiro_1_data_envio: data.parceiro_1_data_envio || '',
              parceiro_1_data_limite_retorno: data.parceiro_1_data_limite_retorno || '',
              parceiro_1_retornou: data.parceiro_1_retornou || '',
              parceiro_1_data_retorno: data.parceiro_1_data_retorno || '',
              terreno_qualificado: data.terreno_qualificado || '',
              motivo_descarte: data.motivo_descarte || '',
              motivo_descarte_detalhe: data.motivo_descarte_detalhe || '',
              observacoes: data.observacoes || '',
              descartado_definitivo: data.descartado_definitivo ? 1 : 0,
              descartado_em: data.descartado_em || '',
              etiquetas: etiquetasJson,
              created: data.created || null,
            })
            .execute()

          inserted++
        } catch (err) {
          errors.push({
            index: i,
            titulo: data.titulo,
            error: err ? err.message : String(err),
          })
          if (errors.length >= 10) break
        }
      }
    })

    return c.json(200, {
      success: errors.length === 0,
      inserted,
      totalReceived: records.length,
      errorsCount: errors.length,
      errors,
      totalInDb: $app.countRecords('terrenos_prospeccao_ativa'),
    })
  } catch (err) {
    return c.json(500, {
      success: false,
      error: err ? err.message : String(err),
    })
  }
})

// Endpoint para vincular contatos de parceiros ao final da carga
routerAdd('POST', '/backend/v1/reconciliar-parceiros-terrenos', (c) => {
  try {
    // Atualiza contagem de terrenos em cada parceiro cadastrado
    const colParceiros = $app.findCollectionByNameOrId('parceiros')
    const parceiros = $app.findRecordsByFilter('parceiros', '1=1', '', 5000, 0)
    let atualizados = 0

    for (let i = 0; i < parceiros.length; i++) {
      const p = parceiros[i]
      const tel = (p.getString('telefone') || '').replace(/\D/g, '')
      const email = (p.getString('email') || '').trim().toLowerCase()
      const nome = (p.getString('nome') || '').trim().toLowerCase()

      // Conta terrenos associados
      let query = 'SELECT count(*) as total FROM terrenos WHERE 1=0'
      const binds = {}
      if (tel && tel.length >= 8) {
        const ultimos8 = tel.slice(-8)
        query += ' OR telefone LIKE {:t}'
        binds['t'] = '%' + ultimos8 + '%'
      }
      if (email && email.includes('@') && !email.includes('ni@ni')) {
        query += ' OR lower(corretor_email) = {:e}'
        binds['e'] = email
      }
      if (nome && nome.length >= 4) {
        query += ' OR lower(corretor_nome) = {:n}'
        binds['n'] = nome
      }

      const row = {}
      $app.db().newQuery(query).bind(binds).one(row)
      const count = (row && row.total) || 0
      p.set('quantidade_terrenos', count)
      $app.save(p)
      atualizados++
    }

    return c.json(200, {
      success: true,
      parceirosAtualizados: atualizados,
    })
  } catch (err) {
    return c.json(500, {
      success: false,
      error: String(err),
    })
  }
})
