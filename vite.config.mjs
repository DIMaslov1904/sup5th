import { fileURLToPath } from "url"
import { dirname, resolve } from "path"
import { crx } from "@crxjs/vite-plugin"
import tailwindcss from "@tailwindcss/vite"
import vue from "@vitejs/plugin-vue"
import { defineConfig } from "vite"
import zipPack from "vite-plugin-zip-pack"
import { createManifest } from "./manifest.config.mjs"

const rootDir = dirname(fileURLToPath(import.meta.url))

export default defineConfig(({ mode }) => {
  const browser = mode === 'firefox' || mode === 'release-firefox' ? 'firefox' : 'chrome'
  const release = mode === 'release' || mode === 'release-firefox'
  const manifest = createManifest(browser)
  const outDir = browser === 'chrome' ? 'dist' : `dist-${browser}`
  return {
    plugins: [
      vue(),
      tailwindcss(),
      crx({ manifest, browser }),
      release && zipPack({
        inDir: outDir,
        outDir: 'release',
        outFileName: `sup5th-${browser === 'chrome' ? 'chromium' : browser}-v${manifest.version}.zip`,
        done: error => { if (error) throw error }
      })
    ],
    resolve: {
      alias: {
        "@": resolve(rootDir, "src")
      }
    },
    build: {
      outDir,
      rolldownOptions: {
        input: {
          'src/sidepanel/index': resolve(rootDir, 'src/sidepanel/index.html'),
          'src/biometric/index': resolve(rootDir, 'src/biometric/index.html'),
          'src/social-preview/index': resolve(rootDir, 'src/social-preview/index.html'),
          ...(browser === 'chrome'
            ? { 'src/offscreen/index': resolve(rootDir, 'src/offscreen/index.html') }
            : {})
        }
      },
      modulePreload: { polyfill: false }
    },
    server: {
      watch: {
        usePolling: true
      }
    }
  }
})
