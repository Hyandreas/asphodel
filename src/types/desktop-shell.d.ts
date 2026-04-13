export {};

declare global {
  interface Window {
    desktopShell?: {
      isDesktop(): Promise<boolean>;
      openCaptureWindow(): Promise<void>;
      closeCurrentWindow(): Promise<void>;
    };
  }
}
