/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { buzzServer } from './server/buzz.ts'

// npm run share 会把 Cloudflare 临时隧道的地址放进 QUIZ_PUBLIC_URL，只放行这一个域名
const publicHost = process.env.QUIZ_PUBLIC_URL ? new URL(process.env.QUIZ_PUBLIC_URL).hostname : null

// base: './' 让打包后的 dist 放在任何路径下都能打开
export default defineConfig({
  base: './',
  // buzzServer：手机抢答用的接口，开发和预览服务器都带
  plugins: [react(), buzzServer()],
  server: { host: true },
  preview: { host: true, allowedHosts: publicHost ? [publicHost] : [] },
  // 题库直接打进包里（约 140 KB gzip），不必再拆
  build: { chunkSizeWarningLimit: 800 },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
