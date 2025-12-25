// DOM Elements
const btnSelectISO = document.getElementById('btnSelectISO');
const btnChangeISO = document.getElementById('btnChangeISO');
const isoDescription = document.getElementById('isoDescription');
const isoActions = document.getElementById('isoActions');
const isoStatus = document.getElementById('isoStatus');
const step1 = document.getElementById('step1');

const btnSelectUSB = document.getElementById('btnSelectUSB');
const btnChangeUSB = document.getElementById('btnChangeUSB');
const btnRefreshUSB = document.getElementById('btnRefreshUSB');
const usbDescription = document.getElementById('usbDescription');
const usbActions = document.getElementById('usbActions');
const usbStatus = document.getElementById('usbStatus');
const step2 = document.getElementById('step2');

const btnFlash = document.getElementById('btnFlash');
const flashDescription = document.getElementById('flashDescription');
const step3 = document.getElementById('step3');

const progressSection = document.getElementById('progressSection');
const progressFill = document.getElementById('progressFill');
const progressPercentage = document.getElementById('progressPercentage');
const progressLabel = document.getElementById('progressLabel');
const progressDetail = document.getElementById('progressDetail');
const statusMessage = document.getElementById('statusMessage');

// USB Modal
const usbModal = document.getElementById('usbModal');
const usbList = document.getElementById('usbList');
const btnCloseUSBModal = document.getElementById('btnCloseUSBModal');
const btnRefreshDrives = document.getElementById('btnRefreshDrives');

// Confirm Modal
const confirmModal = document.getElementById('confirmModal');
const confirmIsoName = document.getElementById('confirmIsoName');
const confirmUsbName = document.getElementById('confirmUsbName');
const btnCancelFlash = document.getElementById('btnCancelFlash');
const btnConfirmFlash = document.getElementById('btnConfirmFlash');

// Install Modal
const installModal = document.getElementById('installModal');
const btnInstall = document.getElementById('btnInstall');
const btnCloseInstallModal = document.getElementById('btnCloseInstallModal');
const btnInstallLinux = document.getElementById('btnInstallLinux');
const btnInstallWindows = document.getElementById('btnInstallWindows');
const btnInstallMac = document.getElementById('btnInstallMac');

// State
let selectedISO = null;
let selectedUSB = null;
let usbDrives = [];
let isWriting = false;

// ==================== ISO Selection ====================

btnSelectISO.addEventListener('click', async () => {
    const isoFile = await window.electronAPI.selectISO();
    if (isoFile) {
        selectISO(isoFile);
    }
});

btnChangeISO.addEventListener('click', async () => {
    const isoFile = await window.electronAPI.selectISO();
    if (isoFile) {
        selectISO(isoFile);
    }
});

function selectISO(isoFile) {
    selectedISO = isoFile;

    // Update UI
    isoDescription.textContent = isoFile.name;
    isoDescription.classList.add('selected');
    btnSelectISO.style.display = 'none';
    isoActions.style.display = 'flex';
    isoStatus.style.display = 'flex';
    step1.classList.add('completed');

    updateFlashButton();
    showStatus(`Dipilih: ${isoFile.name} (${isoFile.size})`, 'info');
}

// ==================== USB Selection ====================

btnSelectUSB.addEventListener('click', () => {
    openUSBModal();
});

btnChangeUSB.addEventListener('click', () => {
    openUSBModal();
});

btnRefreshUSB.addEventListener('click', () => {
    refreshUSBDrives();
});

btnCloseUSBModal.addEventListener('click', () => {
    usbModal.classList.remove('active');
});

btnRefreshDrives.addEventListener('click', () => {
    refreshUSBDrives();
});

async function openUSBModal() {
    usbModal.classList.add('active');
    await refreshUSBDrives();
}

async function refreshUSBDrives() {
    usbList.innerHTML = `
        <div class="loading-drives">
            <div class="spinner"></div>
            <p>Memindai USB drive...</p>
        </div>
    `;

    try {
        usbDrives = await window.electronAPI.scanUSB();
        renderUSBList();
    } catch (error) {
        usbList.innerHTML = `
            <div class="no-drives">
                <svg viewBox="0 0 24 24" fill="none">
                    <path d="M18.364 5.636a9 9 0 11-12.728 12.728 9 9 0 0112.728-12.728zM12 8v4m0 4h.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                </svg>
                <p>Gagal memindai USB drive</p>
            </div>
        `;
    }
}

function renderUSBList() {
    if (usbDrives.length === 0) {
        usbList.innerHTML = `
            <div class="no-drives">
                <svg viewBox="0 0 24 24" fill="none">
                    <rect x="6" y="3" width="12" height="18" rx="2" stroke="currentColor" stroke-width="2"/>
                    <path d="M10 7h4M10 11h4M10 15h4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                </svg>
                <p>Tidak ada USB drive terdeteksi</p>
                <p style="font-size: 12px; margin-top: 8px;">Masukkan USB drive dan klik Segarkan</p>
            </div>
        `;
        return;
    }

    usbList.innerHTML = usbDrives.map((usb, index) => `
        <div class="usb-item" data-index="${index}">
            <div class="usb-item-icon">
                <svg viewBox="0 0 24 24" fill="none">
                    <rect x="6" y="3" width="12" height="18" rx="2" stroke="currentColor" stroke-width="2"/>
                    <path d="M10 7h4M10 11h4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                </svg>
            </div>
            <div class="usb-item-info">
                <div class="usb-item-name">${usb.model}</div>
                <div class="usb-item-details">${usb.device}</div>
            </div>
            <div class="usb-item-size">${usb.size}</div>
        </div>
    `).join('');

    // Add click handlers
    document.querySelectorAll('.usb-item').forEach(item => {
        item.addEventListener('click', () => {
            const index = parseInt(item.dataset.index);
            selectUSB(usbDrives[index]);
            usbModal.classList.remove('active');
        });
    });
}

function selectUSB(usb) {
    selectedUSB = usb;

    // Update UI
    usbDescription.textContent = `${usb.model} (${usb.size})`;
    usbDescription.classList.add('selected');
    btnSelectUSB.style.display = 'none';
    usbActions.style.display = 'flex';
    usbStatus.style.display = 'flex';
    step2.classList.add('completed');

    updateFlashButton();
    showStatus(`Tujuan: ${usb.device} - ${usb.model} (${usb.size})`, 'info');
}

// ==================== Flash ====================

function updateFlashButton() {
    const canFlash = selectedISO && selectedUSB && !isWriting;
    btnFlash.disabled = !canFlash;

    if (canFlash) {
        flashDescription.textContent = 'Klik untuk mulai menulis';
        step3.classList.add('active');
    } else if (isWriting) {
        flashDescription.textContent = 'Sedang menulis...';
    } else if (!selectedISO) {
        flashDescription.textContent = 'Pilih file ISO terlebih dahulu';
    } else {
        flashDescription.textContent = 'Pilih USB drive';
    }
}

btnFlash.addEventListener('click', () => {
    if (!selectedISO || !selectedUSB) return;

    // Show confirmation modal
    confirmIsoName.textContent = selectedISO.name;
    confirmUsbName.textContent = `${selectedUSB.device} (${selectedUSB.model})`;
    confirmModal.classList.add('active');
});

btnCancelFlash.addEventListener('click', () => {
    confirmModal.classList.remove('active');
});

btnConfirmFlash.addEventListener('click', async () => {
    confirmModal.classList.remove('active');
    await startFlashing();
});

async function startFlashing() {
    isWriting = true;
    updateFlashButton();

    // Update UI for flashing state
    step3.classList.remove('active');
    step3.classList.add('flashing');
    btnFlash.innerHTML = '<span class="btn-text">Menulis...</span>';
    btnFlash.disabled = true;

    // Show progress
    progressSection.style.display = 'block';
    progressFill.style.width = '0%';
    progressPercentage.textContent = '0%';
    progressLabel.textContent = 'Sedang menulis...';
    progressDetail.textContent = 'Memulai proses penulisan...';

    showStatus('Menulis ISO ke USB... Harap tunggu dan jangan cabut USB!', 'info');

    try {
        await window.electronAPI.writeISO(selectedISO.path, selectedUSB.device);

        // Success
        progressFill.style.width = '100%';
        progressPercentage.textContent = '100%';
        progressLabel.textContent = 'Selesai!';
        progressDetail.textContent = 'USB bootable berhasil dibuat!';

        step3.classList.remove('flashing');
        step3.classList.add('completed');

        showStatus('✅ USB Bootable berhasil dibuat! Anda dapat mencabut USB dengan aman.', 'success');
    } catch (error) {
        showStatus(`❌ Gagal menulis: ${error.message}`, 'error');
        progressLabel.textContent = 'Gagal';
        progressDetail.textContent = error.message;
    } finally {
        isWriting = false;
        btnFlash.innerHTML = '<span class="btn-text">Tulis!</span>';
        updateFlashButton();
    }
}

// Progress listener
window.electronAPI.onWriteProgress((progress) => {
    progressFill.style.width = `${progress}%`;
    progressPercentage.textContent = `${progress}%`;

    if (progress < 100) {
        progressDetail.textContent = `Menulis ke ${selectedUSB.device}...`;
    }
});

// ==================== Install Modal ====================

btnInstall.addEventListener('click', () => {
    installModal.classList.add('active');
});

btnCloseInstallModal.addEventListener('click', () => {
    installModal.classList.remove('active');
});

btnInstallLinux.addEventListener('click', async () => {
    installModal.classList.remove('active');
    showStatus('Memulai build untuk Linux... Cek terminal untuk progres.', 'info');
    try {
        await window.electronAPI.buildApp('linux');
        showStatus('✅ Build Linux selesai! Cek folder dist/', 'success');
    } catch (error) {
        showStatus(`❌ Build gagal: ${error.message}`, 'error');
    }
});

btnInstallWindows.addEventListener('click', async () => {
    installModal.classList.remove('active');
    showStatus('Memulai build untuk Windows... Cek terminal untuk progres.', 'info');
    try {
        await window.electronAPI.buildApp('win');
        showStatus('✅ Build Windows selesai! Cek folder dist/', 'success');
    } catch (error) {
        showStatus(`❌ Build gagal: ${error.message}`, 'error');
    }
});

btnInstallMac.addEventListener('click', async () => {
    installModal.classList.remove('active');
    showStatus('Memulai build untuk macOS... Cek terminal untuk progres.', 'info');
    try {
        await window.electronAPI.buildApp('mac');
        showStatus('✅ Build macOS selesai! Cek folder dist/', 'success');
    } catch (error) {
        showStatus(`❌ Build gagal: ${error.message}`, 'error');
    }
});

// ==================== Helpers ====================

function showStatus(message, type) {
    statusMessage.textContent = message;
    statusMessage.className = 'status-message ' + type;
}

// Close modals on outside click
usbModal.addEventListener('click', (e) => {
    if (e.target === usbModal) {
        usbModal.classList.remove('active');
    }
});

confirmModal.addEventListener('click', (e) => {
    if (e.target === confirmModal) {
        confirmModal.classList.remove('active');
    }
});

installModal.addEventListener('click', (e) => {
    if (e.target === installModal) {
        installModal.classList.remove('active');
    }
});

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        usbModal.classList.remove('active');
        confirmModal.classList.remove('active');
        installModal.classList.remove('active');
    }
});

// Initialize - Auto scan USB
document.addEventListener('DOMContentLoaded', async () => {
    try {
        usbDrives = await window.electronAPI.scanUSB();
    } catch (error) {
        // Silent fail on initial scan
    }
});
