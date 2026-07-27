// Configuration
const API_BASE = '/api';
const POLL_INTERVAL = 3000; // Poll every 3 seconds
const RESET_POLL_INTERVAL = 2000; // Poll every 2 seconds during reset

// State management
let currentStatus = 'Offline';
let isResetting = false;
let pollInterval = null;
let resetPollInterval = null;

// DOM Elements
const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');
const containerState = document.getElementById('containerState');
const lastUpdate = document.getElementById('lastUpdate');
const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');
const restartBtn = document.getElementById('restartBtn');
const resetBtn = document.getElementById('resetBtn');
const resetProgress = document.getElementById('resetProgress');
const progressStatus = document.getElementById('progressStatus');
const progressBar = document.getElementById('progressBar');
const logsContainer = document.getElementById('logsContainer');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    console.log('App initialized');
    addLog('System initialized. Ready to manage Redroid.', 'info');
    startStatusPolling();
    updateButtonStates();
});

// Polling function
function startStatusPolling() {
    if (pollInterval) clearInterval(pollInterval);
    
    // Initial status check
    updateStatus();
    
    // Poll status every interval
    pollInterval = setInterval(updateStatus, POLL_INTERVAL);
}

async function updateStatus() {
    try {
        const response = await fetch(`${API_BASE}/status`);
        const data = await response.json();
        currentStatus = data.status;
        updateUI();
        updateButtonStates();
    } catch (error) {
        console.error('Error fetching status:', error);
        currentStatus = 'Offline';
        updateUI();
        addLog(`Error fetching status: ${error.message}`, 'error');
    }
}

function updateUI() {
    // Update status dot and text
    statusDot.className = 'status-dot';
    statusText.textContent = currentStatus;
    containerState.textContent = currentStatus;
    lastUpdate.textContent = new Date().toLocaleTimeString();

    // Update status indicator styling
    switch (currentStatus) {
        case 'Running':
            statusDot.classList.add('online');
            break;
        case 'Booting':
            statusDot.classList.add('booting');
            break;
        case 'Offline':
            statusDot.classList.add('offline');
            break;
        default:
            statusDot.classList.add('offline');
    }
}

function updateButtonStates() {
    const isRunning = currentStatus === 'Running';
    const isOffline = currentStatus === 'Offline';
    const isBooting = currentStatus === 'Booting';

    startBtn.disabled = isRunning || isBooting || isResetting;
    stopBtn.disabled = isOffline || isResetting;
    restartBtn.disabled = isOffline || isResetting;
    resetBtn.disabled = isResetting;
}

// API Handlers
async function handleStart() {
    if (isResetting) return;
    
    startBtn.disabled = true;
    addLog('Starting Redroid...', 'info');
    
    try {
        const response = await fetch(`${API_BASE}/start`, { method: 'POST' });
        const data = await response.json();
        
        if (response.ok) {
            addLog('Redroid started successfully', 'success');
            await updateStatus();
        } else {
            addLog(`Failed to start: ${data.error || 'Unknown error'}`, 'error');
        }
    } catch (error) {
        console.error('Error starting Redroid:', error);
        addLog(`Error starting Redroid: ${error.message}`, 'error');
    } finally {
        startBtn.disabled = false;
    }
}

async function handleStop() {
    if (isResetting) return;
    
    stopBtn.disabled = true;
    addLog('Stopping Redroid...', 'info');
    
    try {
        const response = await fetch(`${API_BASE}/stop`, { method: 'POST' });
        const data = await response.json();
        
        if (response.ok) {
            addLog('Redroid stopped successfully', 'success');
            await updateStatus();
        } else {
            addLog(`Failed to stop: ${data.error || 'Unknown error'}`, 'error');
        }
    } catch (error) {
        console.error('Error stopping Redroid:', error);
        addLog(`Error stopping Redroid: ${error.message}`, 'error');
    } finally {
        stopBtn.disabled = false;
    }
}

async function handleRestart() {
    if (isResetting) return;
    
    restartBtn.disabled = true;
    addLog('Restarting Redroid...', 'info');
    
    try {
        const response = await fetch(`${API_BASE}/restart`, { method: 'POST' });
        const data = await response.json();
        
        if (response.ok) {
            addLog('Redroid restarted successfully', 'success');
            // Poll more frequently during restart
            await updateStatus();
        } else {
            addLog(`Failed to restart: ${data.error || 'Unknown error'}`, 'error');
        }
    } catch (error) {
        console.error('Error restarting Redroid:', error);
        addLog(`Error restarting Redroid: ${error.message}`, 'error');
    } finally {
        restartBtn.disabled = false;
    }
}

async function handleReset() {
    if (isResetting) return;
    
    // Confirmation dialog
    if (!confirm('⚠️ This will completely reset Redroid. All data will be lost. Are you sure?')) {
        return;
    }
    
    isResetting = true;
    resetBtn.disabled = true;
    resetProgress.style.display = 'block';
    addLog('Starting Redroid reset process...', 'warning');
    
    // Reset progress UI
    resetProgressBar(0);
    progressStatus.textContent = 'Initializing reset...';
    resetSteps();
    
    try {
        const response = await fetch(`${API_BASE}/reset`, { method: 'POST' });
        const data = await response.json();
        
        if (response.status === 202 || response.ok) {
            addLog('Reset initiated. Monitoring progress...', 'info');
            
            // Start polling for status during reset
            let resetProgress = 0;
            let step = 1;
            let attempts = 0;
            const maxAttempts = 120; // 4 minutes max
            
            if (resetPollInterval) clearInterval(resetPollInterval);
            
            resetPollInterval = setInterval(async () => {
                attempts++;
                
                // Update progress bar
                resetProgress = Math.min(resetProgress + Math.random() * 15, 95);
                resetProgressBar(resetProgress);
                
                // Simulate step progression
                if (resetProgress > step * 15) {
                    markStepActive(step);
                    if (step > 1) markStepCompleted(step - 1);
                    step++;
                }
                
                // Check actual status
                await updateStatus();
                
                if (currentStatus === 'Running') {
                    // Reset complete
                    clearInterval(resetPollInterval);
                    resetProgressBar(100);
                    progressStatus.textContent = 'Reset complete!';
                    markStepCompleted(6);
                    addLog('Redroid reset complete and running!', 'success');
                    
                    setTimeout(() => {
                        isResetting = false;
                        resetBtn.disabled = false;
                        resetProgress.style.display = 'none';
                        updateButtonStates();
                    }, 2000);
                } else if (attempts >= maxAttempts) {
                    // Timeout
                    clearInterval(resetPollInterval);
                    addLog('Reset timeout. Please check manually.', 'error');
                    isResetting = false;
                    resetBtn.disabled = false;
                    updateButtonStates();
                }
            }, RESET_POLL_INTERVAL);
            
        } else {
            addLog(`Failed to reset: ${data.error || 'Unknown error'}`, 'error');
            isResetting = false;
            resetBtn.disabled = false;
            resetProgress.style.display = 'none';
            updateButtonStates();
        }
    } catch (error) {
        console.error('Error resetting Redroid:', error);
        addLog(`Error resetting Redroid: ${error.message}`, 'error');
        isResetting = false;
        resetBtn.disabled = false;
        resetProgress.style.display = 'none';
        updateButtonStates();
    }
}

// Progress UI helpers
function resetProgressBar(percentage) {
    progressBar.style.width = percentage + '%';
}

function resetSteps() {
    for (let i = 1; i <= 6; i++) {
        const step = document.getElementById(`step${i}`);
        step.classList.remove('active', 'completed');
    }
}

function markStepActive(stepNum) {
    const step = document.getElementById(`step${stepNum}`);
    if (step) {
        step.classList.remove('completed');
        step.classList.add('active');
    }
}

function markStepCompleted(stepNum) {
    const step = document.getElementById(`step${stepNum}`);
    if (step) {
        step.classList.remove('active');
        step.classList.add('completed');
    }
}

// Logging function
function addLog(message, type = 'info') {
    const logEntry = document.createElement('div');
    logEntry.className = `log-entry ${type}`;
    logEntry.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
    
    logsContainer.appendChild(logEntry);
    
    // Auto-scroll to bottom
    logsContainer.scrollTop = logsContainer.scrollHeight;
    
    // Keep only last 50 logs
    const logs = logsContainer.querySelectorAll('.log-entry');
    if (logs.length > 50) {
        logs[0].remove();
    }
}

// Toast notification
function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    
    document.body.appendChild(toast);
    
    setTimeout(() => {
        toast.style.animation = 'slideInRight 0.3s ease-out reverse';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
    if (pollInterval) clearInterval(pollInterval);
    if (resetPollInterval) clearInterval(resetPollInterval);
});
