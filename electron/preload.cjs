/* eslint-disable @typescript-eslint/no-require-imports */
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("desktopShell", {
  isDesktop: () => ipcRenderer.invoke("desktop-shell:is-desktop"),
  openCaptureWindow: () => ipcRenderer.invoke("desktop-shell:open-capture-window"),
  closeCurrentWindow: () => ipcRenderer.invoke("desktop-shell:close-current-window"),
});
