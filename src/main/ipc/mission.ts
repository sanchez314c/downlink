import { ipcMain } from 'electron'

export function registerMissionHandlers(): void {
  ipcMain.handle('mission:getTasks', async (_e, status?: string) => {
    const { getTasks } = await import('../services/mission-ops.js')
    return getTasks(status)
  })

  ipcMain.handle('mission:createTask', async (_e, input: Parameters<typeof import('../services/mission-ops.js')['createTask']>[0]) => {
    const { createTask } = await import('../services/mission-ops.js')
    return createTask(input)
  })

  ipcMain.handle('mission:updateTask', async (_e, id: number, patch: Record<string, unknown>) => {
    const { updateTask } = await import('../services/mission-ops.js')
    updateTask(id, patch)
  })

  ipcMain.handle('mission:deleteTask', async (_e, id: number) => {
    const { deleteTask } = await import('../services/mission-ops.js')
    deleteTask(id)
  })

  ipcMain.handle('mission:computeCoverage', async (_e, args: { tleLine1: string; tleLine2: string; noradId: number; observer: { lat: number; lon: number; alt: number }; days: number; minElevation: number; sensor?: string; aoiLabel?: string }) => {
    const { computeCoverage } = await import('../services/mission-ops.js')
    return computeCoverage(args.tleLine1, args.tleLine2, args.noradId, args.observer, args.days, args.minElevation, args.sensor || 'EO', args.aoiLabel || '')
  })

  ipcMain.handle('mission:getCoverage', async (_e, noradId?: number, future?: boolean) => {
    const { getCoverageWindows } = await import('../services/mission-ops.js')
    return getCoverageWindows(noradId, future ?? true)
  })

  ipcMain.handle('mission:computeLink', async (_e, params: Parameters<typeof import('../services/mission-ops.js')['computeLinkBudget']>[0]) => {
    const { computeLinkBudget } = await import('../services/mission-ops.js')
    return computeLinkBudget(params)
  })

  ipcMain.handle('mission:saveLink', async (_e, result: Parameters<typeof import('../services/mission-ops.js')['saveLinkBudget']>[0]) => {
    const { saveLinkBudget } = await import('../services/mission-ops.js')
    return saveLinkBudget(result)
  })

  ipcMain.handle('mission:getSavedLinks', async () => {
    const { getSavedLinkBudgets } = await import('../services/mission-ops.js')
    return getSavedLinkBudgets()
  })

  ipcMain.handle('mission:computeFootprint', async (_e, params: Parameters<typeof import('../services/mission-ops.js')['computeSensorFootprint']>[0]) => {
    const { computeSensorFootprint } = await import('../services/mission-ops.js')
    return computeSensorFootprint(params)
  })
}
