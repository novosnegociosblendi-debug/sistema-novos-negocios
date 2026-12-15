/**
 * Rota dedicada para correção em lote dos terrenos já gravados no banco.
 * POST /backend/v1/corrigir-lote-terrenos
 */
routerAdd('POST', '/backend/v1/corrigir-lote-terrenos', (c) => {
  try {
    const rawBody = c.requestInfo().body
    const items = (rawBody && rawBody.items) || []

    if (!Array.isArray(items) || items.length === 0) {
      return c.json(200, {
        success: true,
        updated: 0,
        skipped: 0,
        message: 'Nenhum registro enviado',
      })
    }

    let updated = 0
    let skipped = 0
    const errors = []

    $app.runInTransaction((txApp) => {
      for (let i = 0; i < items.length; i++) {
        const item = items[i]
        try {
          const id = item.id
          const endereco = item.endereco || item.titulo || ''
          const fase = item.fase || ''
          const campos = item.campos || {}

          // Localiza o id se não fornecido diretamente
          let targetId = id
          if (!targetId && endereco) {
            // JSVM: .all() exige ponteiro do goja como out-param — usar arrayOf(new DynamicModel)
            if (fase) {
              try {
                const rows = arrayOf(new DynamicModel({ id: '' }))
                txApp
                  .db()
                  .newQuery(
                    'SELECT id FROM terrenos WHERE (endereco = {:e} OR titulo = {:e}) AND fase = {:f} LIMIT 1',
                  )
                  .bind({ e: endereco, f: fase })
                  .all(rows)
                if (rows.length > 0 && rows[0].id) {
                  targetId = rows[0].id
                }
              } catch (_) {}
            }

            if (!targetId && fase && fase.toLowerCase().startsWith('descarte')) {
              try {
                const rows = arrayOf(new DynamicModel({ id: '' }))
                txApp
                  .db()
                  .newQuery(
                    "SELECT id FROM terrenos WHERE (endereco = {:e} OR titulo = {:e}) AND (fase = 'Descarte' OR fase LIKE 'Descarte%') LIMIT 1",
                  )
                  .bind({ e: endereco })
                  .all(rows)
                if (rows.length > 0 && rows[0].id) {
                  targetId = rows[0].id
                }
              } catch (_) {}
            }

            if (!targetId) {
              try {
                const rows = arrayOf(new DynamicModel({ id: '' }))
                txApp
                  .db()
                  .newQuery(
                    'SELECT id FROM terrenos WHERE (endereco = {:e} OR titulo = {:e}) LIMIT 1',
                  )
                  .bind({ e: endereco })
                  .all(rows)
                if (rows.length > 0 && rows[0].id) {
                  targetId = rows[0].id
                }
              } catch (_) {}
            }
          }
          if (!targetId) {
            skipped++
            continue
          }

          // Constrói o update dinâmico com SQLite
          const sets = []
          const binds = { id: targetId }

          if (campos.fase_origem_descarte !== undefined) {
            sets.push('fase_origem_descarte = {:fase_origem_descarte}')
            binds.fase_origem_descarte = String(campos.fase_origem_descarte || '')
          }

          if (campos.descartado_em !== undefined) {
            sets.push('descartado_em = {:descartado_em}')
            binds.descartado_em = campos.descartado_em ? String(campos.descartado_em) : ''
          }

          if (campos.data_descarte !== undefined) {
            sets.push('data_descarte = {:data_descarte}')
            binds.data_descarte = campos.data_descarte ? String(campos.data_descarte) : ''
          }

          if (campos.qualificacao_resultado !== undefined) {
            sets.push('qualificacao_resultado = {:qualificacao_resultado}')
            binds.qualificacao_resultado = String(campos.qualificacao_resultado || '')
          }

          if (campos.motivo_descarte !== undefined) {
            sets.push('motivo_descarte = {:motivo_descarte}')
            binds.motivo_descarte = String(campos.motivo_descarte || '')
          }

          if (campos.created !== undefined && campos.created) {
            sets.push('created = {:created}')
            binds.created = String(campos.created)
          }

          if (campos.ano_fechamento !== undefined) {
            sets.push('ano_fechamento = {:ano_fechamento}')
            binds.ano_fechamento = Number(campos.ano_fechamento || 0)
          }

          if (sets.length === 0) {
            skipped++
            continue
          }

          sets.push("updated = datetime('now')")

          const querySql = 'UPDATE terrenos SET ' + sets.join(', ') + ' WHERE id = {:id}'
          txApp.db().newQuery(querySql).bind(binds).execute()
          updated++
        } catch (err) {
          errors.push({
            index: i,
            endereco: item.endereco || item.titulo,
            error: err ? err.message : String(err),
          })
          if (errors.length >= 10) break
        }
      }
    })

    return c.json(200, {
      success: errors.length === 0,
      updated,
      skipped,
      totalReceived: items.length,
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

// Endpoint para executar a correção backend diretamente (idempotente)
routerAdd('POST', '/backend/v1/executar-correcao-direta', (c) => {
  try {
    let fechadosAtualizados = 0
    let descartesFaseAtualizados = 0
    let descartesMotivoAtualizados = 0

    $app.runInTransaction((txApp) => {
      // 1. ano_fechamento em Negócio Fechado a partir do ano de created
      // SQLite strftime('%Y', created) ou substr(created, 1, 4)
      const resFechados = txApp
        .db()
        .newQuery(`
        UPDATE terrenos
        SET ano_fechamento = CAST(substr(created, 1, 4) AS INTEGER),
            updated = datetime('now')
        WHERE (fase = 'Negócio Fechado' OR fase = 'negocio fechado')
          AND (ano_fechamento = 0 OR ano_fechamento IS NULL)
          AND created IS NOT NULL
          AND length(created) >= 4
      `)
        .execute()
      fechadosAtualizados = resFechados.rowsAffected()

      // 2. Descartes: remover prefixo "Descarte" de fase_origem_descarte
      const resDescartesFase = txApp
        .db()
        .newQuery(`
        UPDATE terrenos
        SET fase_origem_descarte = CASE
          WHEN fase_origem_descarte LIKE 'Descarte Pré-Qualificação%' OR fase_origem_descarte LIKE 'Descarte Pre-Qualificacao%' THEN 'Pré-Qualificação'
          WHEN fase_origem_descarte LIKE 'Descarte Qualificação%' OR fase_origem_descarte LIKE 'Descarte Qualificacao%' THEN 'Qualificação'
          WHEN fase_origem_descarte LIKE 'Descarte em Proposta%' OR fase_origem_descarte LIKE 'Descarte Proposta%' THEN 'Proposta'
          WHEN fase_origem_descarte LIKE 'Descarte Contrato%' THEN 'Contrato'
          WHEN fase_origem_descarte LIKE 'Descarte Estudo de Implantação%' OR fase_origem_descarte LIKE 'Descarte Estudo de Implantacao%' OR fase_origem_descarte LIKE 'Descarte Estudo%' THEN 'Estudo de Implantação'
          WHEN fase_origem_descarte LIKE 'Descarte%' THEN TRIM(SUBSTR(fase_origem_descarte, 9))
          ELSE fase_origem_descarte
        END,
        updated = datetime('now')
        WHERE fase_origem_descarte LIKE 'Descarte%'
      `)
        .execute()
      descartesFaseAtualizados = resDescartesFase.rowsAffected()

      // 3. Descartes: motivo_descarte vazio -> 'Sem motivo informado'
      const resDescartesMotivo = txApp
        .db()
        .newQuery(`
        UPDATE terrenos
        SET motivo_descarte = 'Sem motivo informado',
            updated = datetime('now')
        WHERE (fase = 'Descarte' OR fase LIKE 'Descarte%')
          AND (motivo_descarte IS NULL OR trim(motivo_descarte) = '')
      `)
        .execute()
      descartesMotivoAtualizados = resDescartesMotivo.rowsAffected()
    })

    return c.json(200, {
      ok: true,
      fechadosAtualizados,
      descartesFaseAtualizados,
      descartesMotivoAtualizados,
      totalTerrenos: $app.countRecords('terrenos'),
    })
  } catch (err) {
    return c.json(500, { ok: false, error: String(err) })
  }
})

// Rota de diagnóstico de amostras e contagens pós-correção
routerAdd('GET', '/backend/v1/diagnostico-correcao-terrenos', (c) => {
  try {
    const total = $app.countRecords('terrenos')

    // JSVM: .all() exige arrayOf(new DynamicModel) como out-param
    const fases = arrayOf(new DynamicModel({ fase: '', total: 0 }))
    $app.db().newQuery('SELECT fase, count(*) as total FROM terrenos GROUP BY fase').all(fases)
    const fasesJson = []
    for (let i = 0; i < fases.length; i++)
      fasesJson.push({ fase: fases[i].fase, total: fases[i].total })

    // Amostra de Descarte
    const rowsDescarte = arrayOf(
      new DynamicModel({
        id: '',
        titulo: '',
        endereco: '',
        fase: '',
        fase_origem_descarte: '',
        descartado_em: '',
        qualificacao_resultado: '',
        motivo_descarte: '',
        created: '',
      }),
    )
    $app
      .db()
      .newQuery(
        "SELECT id, titulo, endereco, fase, fase_origem_descarte, descartado_em, qualificacao_resultado, motivo_descarte, created FROM terrenos WHERE fase = 'Descarte' AND fase_origem_descarte != '' LIMIT 1",
      )
      .all(rowsDescarte)
    const amostraDescarte = rowsDescarte.length > 0 ? rowsDescarte[0] : null

    // Amostra de Terreno Ativo com data antiga (< 2026)
    const rowsAtivo = arrayOf(
      new DynamicModel({ id: '', titulo: '', endereco: '', fase: '', created: '' }),
    )
    $app
      .db()
      .newQuery(
        "SELECT id, titulo, endereco, fase, created FROM terrenos WHERE fase != 'Descarte' AND created < '2026-01-01' LIMIT 1",
      )
      .all(rowsAtivo)
    const amostraAtivo = rowsAtivo.length > 0 ? rowsAtivo[0] : null

    // Amostra de Negócio Fechado
    const rowsFechado = arrayOf(
      new DynamicModel({
        id: '',
        titulo: '',
        endereco: '',
        fase: '',
        ano_fechamento: 0,
        created: '',
      }),
    )
    $app
      .db()
      .newQuery(
        "SELECT id, titulo, endereco, fase, ano_fechamento, created FROM terrenos WHERE fase = 'Negócio Fechado' AND ano_fechamento > 0 LIMIT 1",
      )
      .all(rowsFechado)
    const amostraFechado = rowsFechado.length > 0 ? rowsFechado[0] : null

    return c.json(200, {
      ok: true,
      totalTerrenos: total,
      fases,
      amostraDescarte,
      amostraAtivo,
      amostraFechado,
    })
  } catch (err) {
    return c.json(500, { error: String(err) })
  }
})
