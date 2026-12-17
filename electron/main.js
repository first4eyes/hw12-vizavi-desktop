import { app, BrowserWindow, session } from 'electron'
import { fileURLToPath } from 'node:url'

const page = fileURLToPath(new URL('../dist/index.html', import.meta.url))

function createWindow() {
  const window = new BrowserWindow({
    width: 1180,
    height: 760,
    minWidth: 420,
    minHeight: 560,
    backgroundColor: '#17191c',
    autoHideMenuBar: true,
  })
  window.loadFile(page)
}

app.whenReady().then(() => {
  // Приложению нужны только камера и микрофон, остальные разрешения отклоняем
  session.defaultSession.setPermissionRequestHandler((_contents, permission, callback) => {
    callback(permission === 'media')
  })

  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
