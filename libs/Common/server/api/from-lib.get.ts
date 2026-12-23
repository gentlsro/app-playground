import { defineHandler } from 'nuxt/server'
import { serverFnc } from '../../../../server/utils/server-fnc'
import { fromServer } from '../utils/from-server'

export default defineHandler(() => {
  return {
    fromServer: fromServer(),
    serverFnc: serverFnc(),
  }
})
