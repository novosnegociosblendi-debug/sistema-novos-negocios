migrate(
  (app) => {
    // 0033_fix_parceiros_datas_e_nomes.js
    // Corrige registros existentes onde a data do último contato foi gravada indevidamente no campo 'nome'
    // Ex: nome = '8/11/26', '8/18/26', '7/18/26'
    try {
      const records = app.findRecordsByFilter('parceiros', "nome ~ '/'", '-created', 500, 0)
      for (const rec of records) {
        const nomeOriginal = rec.getString('nome') || ''
        // Se bate com o padrão de data (ex: 8/11/26 ou 08/11/2026)
        const match = nomeOriginal.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/)
        if (match) {
          const p1 = parseInt(match[1], 10)
          const p2 = parseInt(match[2], 10)
          let ano = parseInt(match[3], 10)
          if (ano < 100) {
            ano = ano < 70 ? 2000 + ano : 1900 + ano
          }
          let dia = p1
          let mes = p2
          if (p2 > 12 && p1 <= 12) {
            mes = p1
            dia = p2
          }
          const diaStr = String(dia).padStart(2, '0')
          const mesStr = String(mes).padStart(2, '0')
          const dataIso = `${ano}-${mesStr}-${diaStr} 00:00:00.000Z`

          // Se data_ultimo_contato estiver vazia, preencher com a data que estava no nome
          if (!rec.getString('data_ultimo_contato')) {
            rec.set('data_ultimo_contato', dataIso)
          }

          // Ajustar o nome: se houver empresa, usar a empresa como referência de nome provisório
          // ou tentar achar corretor_nome nos terrenos vinculados pelo telefone ou email
          const empresa = rec.getString('empresa') || ''
          const email = rec.getString('email') || ''
          const telefone = rec.getString('telefone') || ''

          let novoNome = ''

          // Tentar buscar nos terrenos
          if (email && email.includes('@')) {
            try {
              const terrenosEmail = app.findRecordsByFilter(
                'terrenos',
                `corretor_email = '${email}' && corretor_nome != '' && corretor_nome != 'Não informado' && corretor_nome != '${empresa}'`,
                '-created',
                1,
                0,
              )
              if (terrenosEmail.length > 0) {
                novoNome = terrenosEmail[0].getString('corretor_nome')
              }
            } catch (_) {}
          }

          if (!novoNome && empresa) {
            novoNome = empresa
          } else if (!novoNome) {
            novoNome = 'Corretor sem nome'
          }

          rec.set('nome', novoNome)
          app.save(rec)
        }
      }
    } catch (err) {
      console.warn('[0033_fix_parceiros] Falha ao ajustar registros:', err)
    }
  },
  (_) => {
    // Reversão no-op
  },
)
