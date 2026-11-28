import type { CapacitorConfig } from '@capacitor/cli';

/**
 * 随记 · 原生移动端壳（iOS / Android）
 *
 * 说明：桌面端（Windows / macOS）仍然走 Electron，不使用 Capacitor。
 * 移动端复用同一份 Vite 构建产物 dist/，通过 Capacitor 注入原生 WebView。
 *
 * 注意：当前业务代码里不少能力依赖 window.electronAPI（文件读写、录音转写、
 * 本地存储等）。移动端没有这层 bridge，会退化到 localStorage + 浏览器能力，
 * 需要在后续版本补 Capacitor 插件（详见 docs/CLOUD_BUILD.md 的「移动端能力缺口」）。
 */
const config: CapacitorConfig = {
  appId: 'com.suiji.app',
  appName: '随记',
  webDir: 'dist',
  bundledWebRuntime: false,
  server: {
    // 让 WebView 走 https://localhost，避免 file:// 下 fetch / localStorage 的诸多限制
    androidScheme: 'https',
    iosScheme: 'capacitor',
  },
  ios: {
    contentInset: 'always',
    limitsNavigationsToAppBoundDomains: false,
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
  },
};

export default config;
