// The desktop program: runs the same small local server as before and shows the page in a window of its own.
import { app, BrowserWindow, Menu, dialog, screen, session, shell } from 'electron';
import { accessSync, constants, existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'; import path from 'node:path';

// Settings live in a folder next to the .exe, so copying both takes them along. A place that can't be written to (a locked USB stick) falls back to the normal Windows place.
const test = !!process.env.STARSHIP_TEST, home = process.env.PORTABLE_EXECUTABLE_DIR || (app.isPackaged ? path.dirname(process.execPath) : null);
if (home) try { let d = path.join(home, 'Starship Simulator settings'); const old = path.join(home, 'Starship Guy settings');      // its name until December 2026: those settings move over
  if (!existsSync(d) && existsSync(old)) try { renameSync(old, d); } catch { d = old; }
  const p = path.join(d, '.write-test'); mkdirSync(d, { recursive: true }); accessSync(d, constants.W_OK); writeFileSync(p, ''); rmSync(p); app.setPath('userData', d); } catch {}
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');      // the OBS picture must go on while other windows cover this one
app.commandLine.appendSwitch('js-flags', '--expose-gc');      // so that the page can clear up after loading
app.commandLine.appendSwitch('force_high_performance_gpu'); app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); if (process.env.STARSHIP_TEST) app.commandLine.appendSwitch('mute-audio');
Menu.setApplicationMenu(null);

let win = null;
const keys = w => w.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && k.key === 'F11') { e.preventDefault(); w.setFullScreen(!w.isFullScreen()); } });
const prefs = { backgroundThrottling: false, contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false };
const place = test ? { x: -4000, y: 0, focusable: false, skipTaskbar: true } : {};

async function start() {
  const { ready } = await import('./server.mjs'); let url;
  try { url = await ready; } catch (e) {
    dialog.showErrorBox('Starship Simulator can\'t start', e.code === 'EADDRINUSE' ? 'Starship Simulator is already open somewhere on this PC, or its old black window is. Close that one and try again.' : e.message); return app.exit(1);
  }
  // only this program's own pages may use the webcam, and nothing else gets any permission
  const mine = u => { try { return new URL(u).origin === url; } catch { return false; } }, may = ['media', 'clipboard-sanitized-write', 'fullscreen', 'pointerLock'];
  session.defaultSession.setPermissionRequestHandler((wc, what, done, d) => done(may.includes(what) && mine(d.requestingUrl || wc.getURL())));
  session.defaultSession.setPermissionCheckHandler((wc, what, origin) => may.includes(what) && mine(origin));
  app.on('web-contents-created', (_, wc) => {
    wc.on('will-navigate', (e, u) => { if (!mine(u)) e.preventDefault(); });
    wc.setWindowOpenHandler(({ url: u }) => { if (mine(u) && new URL(u).pathname === '/obs') return { action: 'allow', overrideBrowserWindowOptions: { ...place, title: 'Starship Simulator, clean picture', width: 1280, height: 720, useContentSize: true, backgroundColor: '#000000', webPreferences: prefs } };
      if (mine(u) && new URL(u).pathname === '/wall') return { action: 'allow', overrideBrowserWindowOptions: { ...place, title: 'Starship Simulator, all cameras', useContentSize: true, minWidth: 480, minHeight: 320, backgroundColor: '#07090d', webPreferences: { ...prefs, backgroundThrottling: true } /* so that nothing is drawn for it while it is minimised */ } }; if (mine(u) && new URL(u).pathname === '/keys') return { action: 'allow', overrideBrowserWindowOptions: { ...place, title: 'Starship Simulator, hotkeys', useContentSize: true, minWidth: 250, minHeight: 160, maximizable: false, fullscreenable: false, alwaysOnTop: u.endsWith('#pin'), backgroundColor: '#0b0e14', webPreferences: prefs } }; if (u.startsWith('https://')) shell.openExternal(u); return { action: 'deny' }; });
  });
  // the hotkey window: its page says with the end of its address whether it stays on top, and is told when it has been let go after a move
  app.on('browser-window-created', (_, w) => { const small = () => { try { return new URL(w.webContents.getURL()).pathname === '/keys'; } catch { return false; } }; w.webContents.on('did-navigate-in-page', (_, u) => { if (mine(u) && new URL(u).pathname === '/keys') w.setAlwaysOnTop(u.endsWith('#pin')); }); w.on('moved', () => { if (small()) w.webContents.executeJavaScript('window.dropped?.()').catch(() => {}); });
    keys(w); if (win) w.webContents.on('render-process-gone', (_, d) => { if (d.reason !== 'clean-exit') setTimeout(() => { if (!w.isDestroyed()) w.reload(); }, 1000); }); if (win) w.webContents.once('did-finish-load', async () => { try { if (['/wall', '/keys'].includes(new URL(w.webContents.getURL()).pathname)) { const b = w.getBounds(), seen = screen.getAllDisplays().some(d => b.x < d.workArea.x + d.workArea.width - 80 && b.x + b.width > d.workArea.x + 80 && b.y < d.workArea.y + d.workArea.height - 40 && b.y > d.workArea.y - 40); if (!seen && !test) w.center(); /* the screen it was on last time is not there any more */ return; } const [a, b] = await w.webContents.executeJavaScript('[innerWidth, innerHeight]'), [x, y] = w.getSize(); w.setSize(x + 1280 - a, y + 720 - b); } catch {} }); });      // the clean picture: exactly 16:9, no bars; the camera window keeps the size it has
  win = new BrowserWindow({ width: 1440, height: 860, useContentSize: true, minWidth: 640, minHeight: 400, title: 'Starship Simulator', backgroundColor: '#0b1019', show: false, ...place, ...(test ? { width: 1280, height: 720 } : {}), webPreferences: prefs });
  win.once('ready-to-show', () => { if (test) win.showInactive(); else { win.maximize(); win.show(); } });
  win.on('closed', () => app.quit());
  win.webContents.on('render-process-gone', (_, d) => { if (d.reason === 'clean-exit') return; const again = !test && dialog.showMessageBoxSync({ type: 'error', title: 'Starship Simulator', message: 'The picture stopped working (' + d.reason + ').', detail: 'This can happen when the PC runs out of memory.', buttons: ['Start again', 'Close'] }) === 0; if (again) win.reload(); else app.quit(); });
  win.loadURL(url);
}
if (!app.requestSingleInstanceLock()) app.quit();
else { app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } }); app.on('window-all-closed', () => app.quit()); app.whenReady().then(start); }
