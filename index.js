const express = require('express');
const Docker = require('dockerode');
const path = require('path');

const app = express();
const port = process.env.PORT || 3000;

// Dockerode will automatically use DOCKER_HOST environment variable or default to /var/run/docker.sock
const docker = new Docker();

const REDROID_IMAGE = 'abing7k/redroid:a11_gapps_ndk_amd';
const REDROID_SERVICE_NAME = 'redroid';
const REDROID_CONTAINER_NAME = 'redroid-container';
const REDROID_VOLUME_NAME = 'redroid_data';

// Simplified healthcheck for Coolify
app.get('/health', (req, res) => res.status(200).send('OK'));

// Serve static files from the 'public' directory
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

// Explicit root route
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

// Helper function to find the Redroid container dynamically
async function findRedroidContainer() {
  try {
    const containers = await docker.listContainers({ all: true });
    
    // Try to find by exact name or service label or image name
    let containerInfo = containers.find(c => 
      c.Names.includes(`/${REDROID_CONTAINER_NAME}`) ||
      c.Labels['com.docker.compose.service'] === REDROID_SERVICE_NAME ||
      c.Image.includes('redroid')
    );

    if (containerInfo) {
      return docker.getContainer(containerInfo.Id);
    }
    return null;
  } catch (error) {
    console.error('Error finding Redroid container:', error);
    return null;
  }
}

// Helper function to get Redroid container status
async function getRedroidStatus() {
  const container = await findRedroidContainer();
  if (!container) return 'Offline';
  
  try {
    const data = await container.inspect();
    if (data.State.Running) {
      if (data.State.Health && data.State.Health.Status === 'healthy') return 'Running';
      return 'Booting';
    }
    return 'Offline';
  } catch (error) {
    return 'Offline';
  }
}

// API Endpoints
app.get('/api/status', async (req, res) => {
  const status = await getRedroidStatus();
  res.json({ status });
});

app.post('/api/start', async (req, res) => {
  try {
    let container = await findRedroidContainer();
    if (container) {
      await container.start();
      res.json({ message: 'Started' });
    } else {
      res.status(404).json({ error: 'Container not found' });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/stop', async (req, res) => {
  try {
    const container = await findRedroidContainer();
    if (container) {
      await container.stop();
      res.json({ message: 'Stopped' });
    } else {
      res.status(404).json({ error: 'Container not found' });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/restart', async (req, res) => {
  try {
    const container = await findRedroidContainer();
    if (container) {
      await container.restart();
      res.json({ message: 'Restarted' });
    } else {
      res.status(404).json({ error: 'Container not found' });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/reset', async (req, res) => {
  try {
    res.status(202).json({ message: 'Reset initiated' });
    const container = await findRedroidContainer();
    if (container) {
      await container.stop().catch(() => {});
      await container.remove().catch(() => {});
    }
    const volumes = await docker.listVolumes();
    const targetVolume = volumes.Volumes.find(v => v.Name.includes(REDROID_VOLUME_NAME));
    if (targetVolume) {
      const volume = docker.getVolume(targetVolume.Name);
      await volume.remove().catch(() => {});
    }
    // Logic to recreate would go here, but usually docker-compose handles it
  } catch (error) {
    console.error(error);
  }
});

app.listen(port, '0.0.0.0', () => {
  console.log(`Server running on http://0.0.0.0:${port}`);
});
