import { create } from 'zustand'

type ActiveMode = 'tracker' | 'catalog' | 'imagery' | 'analysis' | 'weather' | 'telemetry' | 'maritime' | 'aviation' | 'seismic' | 'sky' | 'mission' | 'alerts' | 'ml' | 'analytics' | 'oplog'
type BottomPanelTab = 'passes' | 'console'

interface UiState {
  activeMode: ActiveMode
  sidebarOpen: boolean
  sidebarWidth: number
  detailPanelOpen: boolean
  detailPanelWidth: number
  bottomPanelOpen: boolean
  bottomPanelHeight: number
  bottomPanelTab: BottomPanelTab

  setMode: (mode: ActiveMode) => void
  toggleSidebar: () => void
  setSidebarWidth: (w: number) => void
  toggleDetailPanel: () => void
  setDetailPanelWidth: (w: number) => void
  toggleBottomPanel: () => void
  setBottomPanelHeight: (h: number) => void
  setBottomPanelTab: (tab: BottomPanelTab) => void
}

export const useUiStore = create<UiState>()((set) => ({
  activeMode: 'tracker',
  sidebarOpen: true,
  sidebarWidth: 260,
  detailPanelOpen: true,
  detailPanelWidth: 320,
  bottomPanelOpen: true,
  bottomPanelHeight: 200,
  bottomPanelTab: 'passes',

  setMode: (mode) => set({ activeMode: mode }),
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  setSidebarWidth: (w) => set({ sidebarWidth: w }),
  toggleDetailPanel: () => set((s) => ({ detailPanelOpen: !s.detailPanelOpen })),
  setDetailPanelWidth: (w) => set({ detailPanelWidth: w }),
  toggleBottomPanel: () => set((s) => ({ bottomPanelOpen: !s.bottomPanelOpen })),
  setBottomPanelHeight: (h) => set({ bottomPanelHeight: h }),
  setBottomPanelTab: (tab) => set({ bottomPanelTab: tab }),
}))
