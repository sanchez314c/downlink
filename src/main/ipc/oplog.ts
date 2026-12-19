import { ipcMain } from 'electron'

export function registerOplogHandlers(): void {
  ipcMain.handle('oplog:get', async (_e, filters?: { category?: string; since?: number; pinnedOnly?: boolean; tag?: string }) => {
    const { getEntries } = await import('../services/operator-log.js')
    return getEntries(filters)
  })

  ipcMain.handle('oplog:add', async (_e, input: Parameters<typeof import('../services/operator-log.js')['addEntry']>[0]) => {
    const { addEntry } = await import('../services/operator-log.js')
    return addEntry(input)
  })

  ipcMain.handle('oplog:update', async (_e, id: number, patch: Record<string, unknown>) => {
    const { updateEntry } = await import('../services/operator-log.js')
    updateEntry(id, patch)
  })

  ipcMain.handle('oplog:delete', async (_e, id: number) => {
    const { deleteEntry } = await import('../services/operator-log.js')
    deleteEntry(id)
  })

  ipcMain.handle('oplog:pin', async (_e, id: number, pinned: boolean) => {
    const { pinEntry } = await import('../services/operator-log.js')
    pinEntry(id, pinned)
  })

  ipcMain.handle('oplog:export', async (_e, filters?: { category?: string; since?: number }) => {
    const { exportBrief } = await import('../services/operator-log.js')
    return exportBrief(filters)
  })
}
