/* eslint-disable @typescript-eslint/no-require-imports */
const path = require("path");
const {
  app,
  BrowserWindow,
  globalShortcut,
  ipcMain,
  nativeImage,
  shell,
} = require("electron");

const DEFAULT_PORT = process.env.PORT || "3000";
const START_URL =
  process.env.ELECTRON_START_URL || `http://localhost:${DEFAULT_PORT}`;
const SHORTCUT = "CommandOrControl+Shift+D";
const APP_ICON_PATH = path.join(__dirname, "..", "public", "icon-512.png");

let mainWindow = null;
let captureWindow = null;

function resolveUrl(route = "/") {
  return new URL(route, START_URL).toString();
}

function createWindow(options = {}) {
  return new BrowserWindow({
    backgroundColor: "#000000",
    icon: APP_ICON_PATH,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      partition: "persist:asphodel",
    },
    ...options,
  });
}

async function createMainWindow() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.focus();
    return mainWindow;
  }

  mainWindow = createWindow({
    width: 1280,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    title: "Asphodel",
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);
    return { action: "deny" };
  });

  await mainWindow.loadURL(resolveUrl("/inbox"));
  return mainWindow;
}

async function openCaptureWindow() {
  if (captureWindow && !captureWindow.isDestroyed()) {
    if (captureWindow.isMinimized()) {
      captureWindow.restore();
    }

    captureWindow.show();
    captureWindow.focus();
    return captureWindow;
  }

  captureWindow = createWindow({
    width: 600,
    height: 400,
    minWidth: 600,
    minHeight: 400,
    maxWidth: 900,
    maxHeight: 760,
    frame: false,
    transparent: false,
    resizable: true,
    maximizable: false,
    fullscreenable: false,
    alwaysOnTop: true,
    title: "Asphodel Capture",
    show: false,
  });

  captureWindow.on("closed", () => {
    captureWindow = null;
  });

  captureWindow.once("ready-to-show", () => {
    captureWindow.show();
    captureWindow.focus();
  });

  await captureWindow.loadURL(resolveUrl("/capture?desktopCapture=1"));
  return captureWindow;
}

function registerShortcuts() {
  globalShortcut.unregisterAll();
  globalShortcut.register(SHORTCUT, () => {
    void openCaptureWindow();
  });
}

ipcMain.handle("desktop-shell:is-desktop", () => true);
ipcMain.handle("desktop-shell:open-capture-window", async () => {
  await openCaptureWindow();
});
ipcMain.handle("desktop-shell:close-current-window", (event) => {
  const window = BrowserWindow.fromWebContents(event.sender);

  if (window && !window.isDestroyed()) {
    window.close();
  }
});

app.whenReady().then(async () => {
  const iconImage = nativeImage.createFromPath(APP_ICON_PATH);

  if (process.platform === "darwin" && !iconImage.isEmpty()) {
    app.dock?.setIcon(iconImage);
  }

  registerShortcuts();
  await createMainWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      void createMainWindow();
    }
  });
});

app.on("will-quit", () => {
  globalShortcut.unregisterAll();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
