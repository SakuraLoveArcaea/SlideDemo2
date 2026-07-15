import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

// https://vite.dev/config/
export default defineConfig({
  base: '/SlideDemo2/',   // GitHub Pages 專案頁面（不是使用者/組織根網域），資源路徑要帶上 repo 名稱這層
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    // 專案化之後不必再犧牲檔案大小去換單檔可攜性：資源一律以獨立檔案輸出，不 base64 內嵌。
    assetsInlineLimit: 0,
  },
  test: {
    environment: 'node',
    include: ['src/core/**/*.spec.ts'],
  },
})
