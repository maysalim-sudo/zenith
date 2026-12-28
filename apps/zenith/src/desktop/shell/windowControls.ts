/** The phone has no window (windowControls.web.ts is the desktop's). */
export const windowControls = {
  minimize: () => {},
  toggleMaximize: () => {},
  close: () => {},
};
export const useWindowState = () => ({ maximized: false, fullscreen: false });
