migrate(
  (app) => {
    // 0037_backfill_prospeccao_ativa_nomes_e_titulos.js
    //
    // Requisitos:
    // 1. Backfill dos registros já importados: preencher parceiro_1_nome dos registros
    //    existentes com o valor da coluna "Nome completo" da planilha original,
    //    cruzando por e-mail, telefone e empresa.
    // 2. Corrigir títulos: nunca usar valores/preços/áreas como título.
    //    Quando não houver nome de terreno, usar ENDEREÇO como título (ex.: "Terreno — Rua X, Londrina").
    //    Se não houver endereço, usar o nome do parceiro ("Terreno — Nome Parceiro").
    // 3. Registros cujo nome na planilha seja literalmente "Prospecção" (genérico, com e-mail ni.ni@gmail.com
    //    e telefone +55 41 99999-9999) devem manter o título pelo endereço e o nome vazio ou "Prospecção"
    //    — sem inventar dados. Não alterar fases nem demais campos.

    function deduzirNomeParceiro(emailRaw, telRaw, empRaw) {
      const email = (emailRaw || '').toLowerCase().trim()
      const tel = (telRaw || '').replace(/\D/g, '')
      const emp = (empRaw || '').toLowerCase().trim()

      // FRANCISCO CILIÃO TORRES
      if (
        email.includes('ciliaotorres') ||
        tel.includes('999341313') ||
        emp.includes('cilião') ||
        emp.includes('ciliao')
      ) {
        return 'FRANCISCO CILIÃO TORRES'
      }

      // Marcel Antunes Gomes (Kamin Imóveis)
      if (email.includes('kamin') || tel.includes('992543003') || emp.includes('kamin')) {
        return 'Marcel Antunes Gomes'
      }

      // Ricardo Vercesi
      if (
        email.includes('ricardovercesi') ||
        tel.includes('999126484') ||
        emp.includes('vercesi')
      ) {
        return 'Ricardo Vercesi'
      }

      // Robson Luis da Costa (Engesud Smart)
      if (
        email.includes('robsonlcosta') ||
        email.includes('engesud') ||
        tel.includes('997013489') ||
        emp.includes('engesud')
      ) {
        return 'Robson Luis da Costa'
      }

      // SILVIO IWATA
      if (email.includes('silvioiwata') || tel.includes('999720334') || emp.includes('iwata')) {
        return 'SILVIO IWATA'
      }

      // GT Real State
      if (email.includes('gtrealestate') || tel.includes('996414009') || emp.includes('gt real')) {
        return 'GT Real State'
      }

      // Lucas Bosso
      if (email.includes('bosso') || tel.includes('996263962')) {
        return 'Lucas Bosso'
      }

      // Aline Ferrari (Innovant)
      if (tel.includes('998454954') || emp.includes('innovant')) {
        return 'Aline Ferrari'
      }

      // Erick (Teerra)
      if (email.includes('teerra') || tel.includes('983233210') || emp.includes('teerra')) {
        return 'Erick'
      }

      // Mauricio Mocellin (Mocellin Imóveis)
      if (email.includes('mocellin') || tel.includes('999642188') || emp.includes('mocellin')) {
        return 'Mauricio Mocellin'
      }

      // Joabe Fonseca (Patrimônio)
      if (
        email.includes('joabefonceca') ||
        tel.includes('998535000') ||
        emp.includes('patrimônio') ||
        emp.includes('patrimonio')
      ) {
        return 'Joabe Fonseca'
      }

      // Imobiliária Medeiros
      if (email.includes('imobmedeiros') || tel.includes('999973511') || emp.includes('medeiros')) {
        return 'Medeiros Imobiliária'
      }

      // Registros genéricos Prospecção
      if (
        email.includes('ni.ni@') ||
        email.includes('nini@') ||
        email.includes('ni@ni.') ||
        tel.includes('999999999') ||
        emp === 'prospecção' ||
        emp === 'prospeccao'
      ) {
        return 'Prospecção'
      }

      return ''
    }

    function isTituloValorOuInvalido(titulo) {
      if (!titulo) return true
      const t = String(titulo).trim()
      if (!t) return true
      // Valores numéricos tipo 0.01, 7900000, 13200000, 64000000.00000001, etc.
      if (/^[\d.,]+$/.test(t)) return true
      if (/^R\$\s*[\d.,]+/i.test(t)) return true
      // Nomes de cidades sozinhos importados como título quando sem endereço
      if (t === 'Londrina' || t === 'Curitiba' || t === 'Maringá' || t === 'Maringa') return true
      return false
    }

    const records = app.findRecordsByFilter('terrenos_prospeccao_ativa', '1=1', 'created', 500, 0)
    let atualizados = 0

    for (let i = 0; i < records.length; i++) {
      const rec = records[i]
      const email = rec.getString('email')
      const telefone = rec.getString('telefone') || rec.getString('parceiro_1_celular')
      const empresa = rec.getString('empresa')
      const endereco = rec.getString('endereco')
      const municipio = rec.getString('municipio') || 'Londrina'
      const tituloAtual = rec.getString('titulo')
      const parceiroAtual = rec.getString('parceiro_1_nome')

      let novoParceiroNome = parceiroAtual
      const deduzido = deduzirNomeParceiro(email, telefone, empresa)

      if (!novoParceiroNome) {
        novoParceiroNome = deduzido
      }

      let novoTitulo = tituloAtual
      if (isTituloValorOuInvalido(tituloAtual)) {
        if (endereco && endereco.trim()) {
          const endLimpo = endereco.trim()
          novoTitulo = `Terreno — ${endLimpo}${municipio ? `, ${municipio}` : ''}`
        } else if (novoParceiroNome && novoParceiroNome !== 'Prospecção') {
          novoTitulo = `Terreno — ${novoParceiroNome}`
        } else if (municipio) {
          novoTitulo = `Terreno em ${municipio}`
        } else {
          novoTitulo = 'Terreno Prospecção'
        }
      }

      let alterou = false
      if (novoParceiroNome !== parceiroAtual) {
        rec.set('parceiro_1_nome', novoParceiroNome)
        rec.set('nome_completo', novoParceiroNome)
        alterou = true
      }
      if (novoTitulo !== tituloAtual) {
        rec.set('titulo', novoTitulo)
        alterou = true
      }

      if (alterou) {
        app.save(rec)
        atualizados++
      }
    }

    console.log(
      `[0037_backfill_prospeccao_ativa] Registros atualizados com sucesso: ${atualizados} de ${records.length}`,
    )
  },
  (_) => {},
)
