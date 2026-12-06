const { app, BrowserWindow, session } = require('electron')
const path = require('node:path')

let mainWindow

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 820,
    minWidth: 360,
    minHeight: 600,
    backgroundColor: '#bde5ed',
    autoHideMenuBar: true,
    icon: path.join(__dirname, '..', 'dist', 'favicon.ico'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  session.defaultSession.setPermissionRequestHandler((contents, permission, callback, details) => {
    const mediaTypes = details.mediaTypes || []
    const cameraOnly = permission === 'media' && mediaTypes.includes('video') && !mediaTypes.includes('audio')
    callback(contents === mainWindow.webContents && cameraOnly)
  })

  session.defaultSession.setPermissionCheckHandler((contents, permission, _origin, details) => {
    const mediaTypes = details.mediaTypes || []
    return contents === mainWindow.webContents &&
      permission === 'media' &&
      mediaTypes.includes('video') &&
      !mediaTypes.includes('audio')
  })

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (url !== mainWindow.webContents.getURL()) event.preventDefault()
  })
  mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
}

app.whenReady().then(() => {
  app.setAppUserModelId('com.beemindgames.desktop')
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
