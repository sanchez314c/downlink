import { ipcMain, BrowserWindow } from 'electron'

export function registerAlertsHandlers(getMainWindow: () => BrowserWindow | null): void {
  ipcMain.handle('alerts:getRules', async () => {
    const { getRules } = await import('../services/alert-engine.js')
    return getRules()
  })

  ipcMain.handle('alerts:createRule', async (_e, input: Parameters<typeof import('../services/alert-engine.js')['createRule']>[0]) => {
    const { createRule } = await import('../services/alert-engine.js')
    return createRule(input)
  })

  ipcMain.handle('alerts:updateRule', async (_e, id: number, patch: Record<string, unknown>) => {
    const { updateRule } = await import('../services/alert-engine.js')
    updateRule(id, patch)
  })

  ipcMain.handle('alerts:deleteRule', async (_e, id: number) => {
    const { deleteRule } = await import('../services/alert-engine.js')
    deleteRule(id)
  })

  ipcMain.handle('alerts:get', async (_e, limit?: number, unackOnly?: boolean) => {
    const { getAlerts } = await import('../services/alert-engine.js')
    return getAlerts(limit ?? 200, unackOnly ?? false)
  })

  ipcMain.handle('alerts:ack', async (_e, id: number) => {
    const { acknowledgeAlert } = await import('../services/alert-engine.js')
    acknowledgeAlert(id)
  })

  ipcMain.handle('alerts:ackAll', async () => {
    const { acknowledgeAll } = await import('../services/alert-engine.js')
    acknowledgeAll()
  })

  ipcMain.handle('alerts:clear', async (_e, beforeTs?: number) => {
    const { clearAlerts } = await import('../services/alert-engine.js')
    clearAlerts(beforeTs)
  })

  ipcMain.handle('alerts:evaluate', async () => {
    const { evaluateAllRules } = await import('../services/alert-engine.js')
    return evaluateAllRules()
  })

  ipcMain.handle('alerts:ensureDefaults', async () => {
    const { ensureDefaultRules } = await import('../services/alert-engine.js')
    ensureDefaultRules()
  })

  ipcMain.handle('alerts:stats', async () => {
    const { getAlertStats } = await import('../services/alert-engine.js')
    return getAlertStats()
  })

  // Background evaluator loop — broadcast new alerts to renderer
  setInterval(async () => {
    try {
      const { evaluateAllRules } = await import('../services/alert-engine.js')
      const results = await evaluateAllRules()
      const fired: Array<{ id: number; source: string; severity: string; title: string; ts: number }> = []
      for (const r of results) {
        for (const a of r.alerts_created) {
          fired.push({
            id: a.id,
            source: a.source,
            severity: a.severity,
            title: a.title,
            ts: a.ts,
          })
        }
      }
      if (fired.length > 0) {
        const win = getMainWindow()
        if (win && !win.isDestroyed()) {
          win.webContents.send('alerts:newAlerts', fired)
        }
      }
    } catch (err) {
      console.error('[Alerts] background evaluator error:', err)
    }
  }, 5 * 60_000)  // every 5 min
}
