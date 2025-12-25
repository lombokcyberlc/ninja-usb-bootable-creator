const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    // Select ISO file directly
    selectISO: () => ipcRenderer.invoke('select-iso'),

    // Legacy: Select folder and scan for ISO files
    selectFolder: () => ipcRenderer.invoke('select-folder'),
    scanISO: (folderPath) => ipcRenderer.invoke('scan-iso', folderPath),

    // USB operations
    scanUSB: () => ipcRenderer.invoke('scan-usb'),

    // Write ISO to USB
    writeISO: (isoPath, usbDevice) => ipcRenderer.invoke('write-iso', { isoPath, usbDevice }),

    // Progress callback
    onWriteProgress: (callback) => ipcRenderer.on('write-progress', (event, progress) => callback(progress)),

    // Build app for platform
    buildApp: (platform) => ipcRenderer.invoke('build-app', platform),

    // Get current platform
    getPlatform: () => ipcRenderer.invoke('get-platform'),

    // Get app version
    getVersion: () => ipcRenderer.invoke('get-version'),

    // Check for updates
    checkUpdates: () => ipcRenderer.invoke('check-updates'),

    // Update status callback
    onUpdateStatus: (callback) => ipcRenderer.on('update-status', (event, status) => callback(status))
});
