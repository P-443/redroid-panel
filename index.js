const express = require('express');
const path = require('path');
const Docker = require('dockerode');

const app = express();
const port = 3000;
const docker = new Docker();

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

app.get('/health', (req, res) => res.status(200).send('OK'));
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

// Simple status API
app.get('/api/status', async (req, res) => {
    try {
        const containers = await docker.listContainers({ all: true });
        const redroid = containers.find(c => c.Image.includes('redroid'));
        res.json({ status: redroid ? (redroid.State === 'running' ? 'Running' : 'Offline') : 'Not Found' });
    } catch (e) {
        res.json({ status: 'Error' });
    }
});

app.listen(port, '0.0.0.0', () => {
    console.log(`Server running on port ${port}`);
});
