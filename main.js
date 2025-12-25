const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const { exec, spawn } = require('child_process');
const fs = require('fs');
const os = require('os');

// Auto updater
const { autoUpdater } = require('electron-updater');

let mainWindow;

// Detect current OS
const platform = os.platform(); // 'linux', 'darwin', 'win32'

// Configure auto updater
autoUpdater.autoDownload = true;
autoUpdater.autoInstallOnAppQuit = true;

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 950,
        height: 650,
        minWidth: 850,
        minHeight: 580,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false
        },
        titleBarStyle: 'default',
        backgroundColor: '#0d0d0d',
        icon: path.join(__dirname, 'assets', 'icon.png')
    });

    mainWindow.loadFile('renderer/index.html');

    // Check for updates after window is ready
    mainWindow.webContents.on('did-finish-load', () => {
        checkForUpdates();
    });

    // Uncomment for devtools
    // mainWindow.webContents.openDevTools();
}

// Auto Update Functions
function checkForUpdates() {
    // Don't check for updates in development
    if (!app.isPackaged) {
        console.log('Skipping update check in development mode');
        mainWindow.webContents.send('update-status', { status: 'dev-mode' });
        return;
    }

    autoUpdater.checkForUpdatesAndNotify();
}

// Auto updater events
autoUpdater.on('checking-for-update', () => {
    console.log('Checking for updates...');
    if (mainWindow) {
        mainWindow.webContents.send('update-status', { status: 'checking' });
    }
});

autoUpdater.on('update-available', (info) => {
    console.log('Update available:', info.version);
    if (mainWindow) {
        mainWindow.webContents.send('update-status', {
            status: 'available',
            version: info.version
        });
    }
});

autoUpdater.on('update-not-available', (info) => {
    console.log('No updates available');
    if (mainWindow) {
        mainWindow.webContents.send('update-status', { status: 'not-available' });
    }
});

autoUpdater.on('download-progress', (progress) => {
    console.log(`Download progress: ${progress.percent.toFixed(1)}%`);
    if (mainWindow) {
        mainWindow.webContents.send('update-status', {
            status: 'downloading',
            percent: progress.percent
        });
    }
});

autoUpdater.on('update-downloaded', (info) => {
    console.log('Update downloaded:', info.version);
    if (mainWindow) {
        mainWindow.webContents.send('update-status', {
            status: 'downloaded',
            version: info.version
        });
    }

    // Show dialog and restart
    dialog.showMessageBox(mainWindow, {
        type: 'info',
        title: 'Update Tersedia',
        message: `Versi ${info.version} sudah diunduh. Aplikasi akan restart untuk menerapkan update.`,
        buttons: ['Restart Sekarang', 'Nanti']
    }).then((result) => {
        if (result.response === 0) {
            autoUpdater.quitAndInstall();
        }
    });
});

autoUpdater.on('error', (error) => {
    console.log('Update error:', error.message);
    if (mainWindow) {
        mainWindow.webContents.send('update-status', {
            status: 'error',
            message: error.message
        });
    }
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});

// IPC Handlers

// Get current platform
ipcMain.handle('get-platform', () => {
    return platform;
});

// Get app version
ipcMain.handle('get-version', () => {
    return app.getVersion();
});

// Manual check for updates
ipcMain.handle('check-updates', () => {
    if (app.isPackaged) {
        autoUpdater.checkForUpdatesAndNotify();
    }
    return { isPackaged: app.isPackaged };
});

// Select ISO file directly
ipcMain.handle('select-iso', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
        properties: ['openFile'],
        title: 'Pilih File ISO',
        filters: [
            { name: 'ISO Images', extensions: ['iso', 'img'] },
            { name: 'Semua File', extensions: ['*'] }
        ]
    });

    if (result.canceled || !result.filePaths[0]) {
        return null;
    }

    const filePath = result.filePaths[0];
    try {
        const stats = fs.statSync(filePath);
        const sizeGB = (stats.size / (1024 * 1024 * 1024)).toFixed(2);
        return {
            path: filePath,
            name: path.basename(filePath),
            size: `${sizeGB} GB`
        };
    } catch {
        return null;
    }
});

// Scan USB drives - OS specific
ipcMain.handle('scan-usb', async () => {
    return new Promise((resolve) => {
        if (platform === 'linux') {
            // Linux: use lsblk
            const cmd = `lsblk -dno NAME,SIZE,MODEL,RM | grep ' 1$' | awk '{print $1","$2","$3}'`;
            exec(cmd, (error, stdout) => {
                if (error) {
                    resolve([]);
                    return;
                }
                const drives = stdout.trim().split('\n').filter(line => line).map(line => {
                    const parts = line.split(',');
                    return {
                        device: `/dev/${parts[0]}`,
                        size: parts[1] || 'Unknown',
                        model: parts[2] || 'USB Drive'
                    };
                });
                resolve(drives);
            });
        } else if (platform === 'darwin') {
            // macOS: use diskutil
            exec('diskutil list external physical', (error, stdout) => {
                if (error) {
                    resolve([]);
                    return;
                }
                const drives = [];
                const lines = stdout.split('\n');
                let currentDevice = null;

                for (const line of lines) {
                    if (line.startsWith('/dev/disk')) {
                        currentDevice = line.split(' ')[0];
                    } else if (currentDevice && line.includes('*')) {
                        const match = line.match(/\*\s+([\d.]+\s+\w+)/);
                        if (match) {
                            drives.push({
                                device: currentDevice,
                                size: match[1],
                                model: 'External Disk'
                            });
                        }
                        currentDevice = null;
                    }
                }
                resolve(drives);
            });
        } else if (platform === 'win32') {
            // Windows: use wmic
            exec('wmic diskdrive where MediaType="Removable Media" get DeviceID,Model,Size /format:csv', (error, stdout) => {
                if (error) {
                    resolve([]);
                    return;
                }
                const lines = stdout.trim().split('\n').filter(l => l && !l.startsWith('Node'));
                const drives = lines.map(line => {
                    const parts = line.split(',');
                    if (parts.length >= 4) {
                        const sizeGB = (parseInt(parts[3]) / (1024 * 1024 * 1024)).toFixed(2);
                        return {
                            device: parts[1],
                            size: `${sizeGB} GB`,
                            model: parts[2] || 'USB Drive'
                        };
                    }
                    return null;
                }).filter(d => d);
                resolve(drives);
            });
        } else {
            resolve([]);
        }
    });
});

// Write ISO to USB - OS specific
ipcMain.handle('write-iso', async (event, { isoPath, usbDevice }) => {
    return new Promise((resolve, reject) => {
        const isoStats = fs.statSync(isoPath);
        const isoSize = isoStats.size;

        if (platform === 'linux') {
            // Linux: unmount and use dd with pkexec
            exec(`sudo umount ${usbDevice}* 2>/dev/null`, () => {
                const ddProcess = spawn('pkexec', [
                    'dd',
                    `if=${isoPath}`,
                    `of=${usbDevice}`,
                    'bs=4M',
                    'status=progress',
                    'conv=fsync'
                ]);

                let lastProgress = 0;

                ddProcess.stderr.on('data', (data) => {
                    const output = data.toString();
                    const match = output.match(/(\d+)\s+bytes/);
                    if (match) {
                        const written = parseInt(match[1]);
                        const progress = Math.min(100, Math.round((written / isoSize) * 100));
                        if (progress !== lastProgress) {
                            lastProgress = progress;
                            mainWindow.webContents.send('write-progress', progress);
                        }
                    }
                });

                ddProcess.on('close', (code) => {
                    if (code === 0) {
                        mainWindow.webContents.send('write-progress', 100);
                        resolve({ success: true });
                    } else {
                        reject(new Error(`Proses berakhir dengan kode ${code}`));
                    }
                });

                ddProcess.on('error', (err) => {
                    reject(err);
                });
            });
        } else if (platform === 'darwin') {
            // macOS: unmount and use dd with sudo
            exec(`diskutil unmountDisk ${usbDevice}`, () => {
                const ddProcess = spawn('sudo', [
                    'dd',
                    `if=${isoPath}`,
                    `of=${usbDevice}`,
                    'bs=4m'
                ]);

                // macOS dd doesn't have progress, simulate it
                let progress = 0;
                const interval = setInterval(() => {
                    if (progress < 95) {
                        progress += 5;
                        mainWindow.webContents.send('write-progress', progress);
                    }
                }, 2000);

                ddProcess.on('close', (code) => {
                    clearInterval(interval);
                    if (code === 0) {
                        mainWindow.webContents.send('write-progress', 100);
                        resolve({ success: true });
                    } else {
                        reject(new Error(`Proses berakhir dengan kode ${code}`));
                    }
                });

                ddProcess.on('error', (err) => {
                    clearInterval(interval);
                    reject(err);
                });
            });
        } else if (platform === 'win32') {
            // Windows: use PowerShell with admin rights
            reject(new Error('Penulisan USB di Windows memerlukan alat tambahan. Gunakan Rufus atau balenaEtcher.'));
        } else {
            reject(new Error('Sistem operasi tidak didukung'));
        }
    });
});

// Build app / Open releases page
ipcMain.handle('build-app', async (event, targetPlatform) => {
    // If running as packaged app, open GitHub releases page
    if (app.isPackaged) {
        shell.openExternal('https://github.com/lombokcyberlc/ninja-usb-bootable-creator/releases');
        return { success: true, message: 'Membuka halaman releases...' };
    }

    // If running in development, try to build
    return new Promise((resolve, reject) => {
        const appDir = __dirname;
        let buildCmd = 'npm run build';

        switch (targetPlatform) {
            case 'linux':
                buildCmd = 'npm run build:linux';
                break;
            case 'win':
                buildCmd = 'npm run build:win';
                break;
            case 'mac':
                buildCmd = 'npm run build:mac';
                break;
            default:
                buildCmd = 'npm run build';
        }

        exec(buildCmd, { cwd: appDir }, (error, stdout, stderr) => {
            if (error) {
                reject(new Error(stderr || error.message));
                return;
            }

            // Open dist folder after build
            const distPath = path.join(appDir, 'dist');
            if (fs.existsSync(distPath)) {
                shell.openPath(distPath);
            }

            resolve({ success: true, output: stdout });
        });
    });
});
