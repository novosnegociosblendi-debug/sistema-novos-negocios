migrate(
  (app) => {
    // 0050: Dump audit info to another record or read directly
    try {
      const rec = app.findRecordById('terrenos', 'tjd87wtmk8y4wy7')
      const obs = rec.getString('observacao')
      console.log('OBSERVACAO_TJD87:' + obs)
    } catch (e) {
      console.log('ERR_0050:' + e)
    }
  },
  (app) => {},
)
