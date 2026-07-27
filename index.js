const express = require('express');
const Docker = require('dockerode');
const path = require('path');

const app = express();
const port = process.env.PORT || 3000;

// Dockerode will automatically use DOCKER_HOST environment variable or default to /var/run/docker.sock
const docker = new Docker();

const REDROID_IMAGE = 'abing7k/redroid:a11_gapps_ndk_amd';
const REDROID_SERVICE_NAME = 'redroid'; // The service name in docker-compose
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
    
    // 1. Try to find by exact name
    let containerInfo = containers.find(c => c.Names.includes(`/${REDROID_CONTAINER_NAME}`));
    
    // 2. If not found, try to find by compose service label (Coolify friendly)
    if (!containerInfo) {
      containerInfo = containers.find(c => 
        c.Labels['com.docker.compose.service'] === REDROID_SERVICE_NAME ||
        c.Image.includes('redroid')
      );
    }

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
  if (!container) {
    return 'Offline';
  }
  try {
    const data = await container.inspect();
    if (data.State.Running) {
      if (data.State.Health && data.State.Health.Status === 'healthy') {
        return 'Running';
      } else if (data.State.Health && data.State.Health.Status === 'unhealthy') {
        return 'Unhealthy';
      } else {
        return 'Booting';
      }
    } else if (data.State.Status === 'exited') {
      return 'Offline';
    } else {
      return 'Unknown';
    }
  } catch (error) {
    console.error('Error inspecting container for status:', error);
    return 'Offline';
  }
}

// API Endpoints
app.get('/api/status', async (req, res) => {
  try {
    const status = await getRedroidStatus();
    res.json({ status });
  } catch (error) {
    console.error('Failed to get Redroid status:', error);
    res.status(500).json({ error: 'Failed to retrieve Redroid status.' });
  }
});

app.post('/api/start', async (req, res) => {
  try {
    let container = await findRedroidContainer();
    if (container) {
      const data = await container.inspect();
      if (data.State.Running) {
        return res.status(200).json({ message: 'Redroid is already running.', status: await getRedroidStatus() });
      }
      await container.start();
      return res.status(200).json({ message: 'Redroid started successfully.', status: await getRedroidStatus() });
    } else {
      await createAndStartRedroidContainer();
      return res.status(200).json({ message: 'Redroid container created and started.', status: await getRedroidStatus() });
    }
  } catch (error) {
    console.error('Error starting Redroid:', error);
    res.status(500).json({ error: 'Failed to start Redroid.' });
  }
});

app.post('/api/stop', async (req, res) => {
  try {
    const container = await findRedroidContainer();
    if (container) {
      await container.stop();
      res.status(200).json({ message: 'Redroid stopped successfully.', status: await getRedroidStatus() });
    } else {
      res.status(404).json({ message: 'Redroid container not found or not running.', status: 'Offline' });
    }
  } catch (error) {
    console.error('Error stopping Redroid:', error);
    res.status(500).json({ error: 'Failed to stop Redroid.' });
  }
});

app.post('/api/restart', async (req, res) => {
  try {
    const container = await findRedroidContainer();
    if (container) {
      await container.restart();
      res.status(200).json({ message: 'Redroid restarted successfully.', status: await getRedroidStatus() });
    } else {
      res.status(404).json({ message: 'Redroid container not found.', status: 'Offline' });
    }
  } catch (error) {
    console.error('Error restarting Redroid:', error);
    res.status(500).json({ error: 'Failed to restart Redroid.' });
  }
});

app.post('/api/reset', async (req, res) => {
  try {
    res.status(202).json({ message: 'Redroid reset initiated. This may take a moment.', status: 'Resetting' });

    const container = await findRedroidContainer();
    if (container) {
      console.log('Stopping and removing existing Redroid container...');
      await container.stop().catch(err => console.warn('Error stopping container:', err.message));
      await container.remove().catch(err => console.warn('Error removing container:', err.message));
    }

    console.log('Removing existing Redroid volume...');
    // We try to find the volume by name or pattern
    const volumes = await docker.listVolumes();
    const targetVolume = volumes.Volumes.find(v => v.Name.includes(REDROID_VOLUME_NAME));
    
    if (targetVolume) {
      const volume = docker.getVolume(targetVolume.Name);
      await volume.remove().catch(err => console.error('Error removing volume:', err.message));
      console.log(`Volume ${targetVolume.Name} removed.`);
    }

    console.log('Creating new Redroid volume and starting new container...');
    await createAndStartRedroidContainer();

    let status = 'Booting';
    let attempts = 0;
    const maxAttempts = 120;
    while (status !== 'Running' && attempts < maxAttempts) {
      await new Promise(resolve => setTimeout(resolve, 5000));
      status = await getRedroidStatus();
      console.log(`Redroid status during reset: ${status}`);
      attempts++;
    }

  } catch (error) {
    console.error('Error resetting Redroid:', error);
  }
});

async function createAndStartRedroidContainer() {
  // Ensure the volume exists (using the default name)
  try {
    await docker.getVolume(REDROID_VOLUME_NAME).inspect();
  } catch (error) {
    if (error.statusCode === 404) {
      await docker.createVolume({ name: REDROID_VOLUME_NAME });
    } else {
      throw error;
    }
  }

  const container = await docker.createContainer({
    Image: REDROID_IMAGE,
    name: REDROID_CONTAINER_NAME,
    ExposedPorts: { '5555/tcp': {} },
    HostConfig: {
      PortBindings: { '5555/tcp': [{ HostPort: '5555' }] },
      Binds: [`${REDROID_VOLUME_NAME}:/data`],
      Devices: [
        { PathOnHost: '/dev/binder', PathInContainer: '/dev/binder' },
        { PathOnHost: '/dev/hwbinder', PathInContainer: '/dev/hwbinder' },
        { PathOnHost: '/dev/vndbinder', PathInContainer: '/dev/vndbinder' },
        { PathOnHost: '/dev/tun', PathInContainer: '/dev/tun' }
      ],
      CapAdd: ['NET_ADMIN'],
      Privileged: true,
    },
    Tty: true,
    OpenStdin: true,
    Healthcheck: {
      Test: ['CMD-SHELL', 'ping -c 1 8.8.8.8 || exit 1'],
      Interval: 5000000000,
      Timeout: 3000000000,
      Retries: 3,
      StartPeriod: 5000000000,
    },
  });

  await container.start();
  return container;
}

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).send('Something broke!');
});

app.listen(port, '0.0.0.0', () => {
  console.log(`Server listening at http://0.0.0.0:${port}`);
});
