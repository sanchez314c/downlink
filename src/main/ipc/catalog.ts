import { ipcMain } from 'electron'

export function registerCatalogHandlers(): void {
  ipcMain.handle('catalog:search', async (_e, params) => {
    const { searchStac } = await import('../services/stac-client.js')
    return searchStac(params)
  })

  ipcMain.handle('catalog:getItem', async (_e, provider: string, itemId: string) => {
    const { getStacItem } = await import('../services/stac-client.js')
    return getStacItem(provider, itemId)
  })

  ipcMain.handle('catalog:getCollections', async (_e, provider: string) => {
    const { getCollections } = await import('../services/stac-client.js')
    return getCollections(provider)
  })

  ipcMain.handle('catalog:getProviders', async () => {
    const { getProviders } = await import('../services/stac-client.js')
    return getProviders()
  })

  ipcMain.handle('catalog:getSearchHistory', async () => {
    const { getSearchHistory } = await import('../services/stac-client.js')
    return getSearchHistory()
  })

  ipcMain.handle('catalog:clearCache', async () => {
    const { clearStacCache } = await import('../services/stac-client.js')
    return clearStacCache()
  })
}
