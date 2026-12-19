import { resolve, join } from 'path'
import { existsSync, cpSync } from 'fs'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import serveStatic from 'serve-static'

function cesiumPlugin(): any {
  const cesiumBuild = resolve('node_modules/cesium/Build/Cesium')
  let isBuild = false

  return {
    name: 'downlink-cesium',
    config(_c: unknown, { command }: { command: string }) {
      isBuild = command === 'build'
      return {
        define: {
          CESIUM_BASE_URL: JSON.stringify('/cesium/')
        }
      }
    },
    configureServer(server: any) {
      server.middlewares.use('/cesium', serveStatic(cesiumBuild, { index: false }))
    },
    closeBundle() {
      if (!isBuild) return
      const outCesium = resolve('out/renderer/cesium')
      if (existsSync(cesiumBuild)) {
        for (const dir of ['Assets', 'ThirdParty', 'Workers', 'Widgets']) {
          const src = join(cesiumBuild, dir)
          if (existsSync(src)) cpSync(src, join(outCesium, dir), { recursive: true })
        }
        const cesiumJs = join(cesiumBuild, 'Cesium.js')
        if (existsSync(cesiumJs)) cpSync(cesiumJs, join(outCesium, 'Cesium.js'))
      }
    },
    transformIndexHtml(): any {
      const prefix = isBuild ? './cesium' : '/cesium'
      return [
        { tag: 'link', attrs: { rel: 'stylesheet', href: `${prefix}/Widgets/widgets.css` }, injectTo: 'head' },
        { tag: 'script', attrs: { src: `${prefix}/Cesium.js` }, injectTo: 'head-prepend' }
      ]
    }
  }
}

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    build: {
      rollupOptions: {
        external: ['better-sqlite3'],
        input: {
          index: resolve('src/main/index.ts'),
          'workers/propagator': resolve('src/main/workers/propagator.ts')
        },
        output: {
          entryFileNames: '[name].js'
        }
      }
    }
  },
  preload: {
    plugins: [externalizeDepsPlugin()]
  },
  renderer: {
    resolve: {
      alias: {
        '@': resolve('src/renderer/src'),
        '#wasm-single-thread': resolve('src/renderer/src/lib/empty-module.ts'),
        '#wasm-multi-thread': resolve('src/renderer/src/lib/empty-module.ts')
      }
    },
    plugins: [react(), tailwindcss(), cesiumPlugin()],
    optimizeDeps: {
      exclude: ['satellite.js'],
      esbuildOptions: {
        target: 'esnext'
      }
    },
    build: {
      target: 'esnext',
      rollupOptions: {
        external: ['cesium'],
        output: {
          globals: { cesium: 'Cesium' }
        }
      }
    }
  }
})
