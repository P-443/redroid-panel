const express = require('express');
const Docker = require('dockerode');
const path = require('path');

const app = express();
const port = process.env.PORT || 3000;

// Dockerode will automatically use DOCKER_HOST environment variable or default to /var/run/docker.sock
const docker = new Docker();

const REDROID_IMAGE = 'abing7k/redroid:a11_gapps_ndk_amd';
const REDROID_CONTAINER_NAME = 'redroid-container';
const REDROID_VOLUME_NAME = 'redroid_data';

// Serve static files from the 'public' directory
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

// Helper function to get Redroid container
async function getRedroidContainer() {
  try {
    const container = docker.getContainer(REDROID_CONTAINER_NAME);
    await container.inspect(); // Check if container exists and is accessible
    return container;
  } catch (error) {
    if (error.statusCode === 404) {
      return null; // Container not found
    }
    console.error('Error getting Redroid container:', error);
    throw error; // Re-throw other errors
  }
}

// Helper function to get Redroid container status
async function getRedroidStatus() {
  const container = await getRedroidContainer();
  if (!container) {
    return 'Offline';
  }
  try {
    const data = await container.inspect();
    if (data.State.Running) {
      // A more robust 'Booting' check would involve checking logs or specific Android services
      // For now, we'll assume 'Running' means ready, and 'Booting' is an intermediate state
      // that might be handled by client-side polling and a more complex server-side check.
      // For simplicity, we'll use a basic healthcheck for the container.
      if (data.State.Health && data.State.Health.Status === 'healthy') {
        return 'Running';
      } else if (data.State.Health && data.State.Health.Status === 'unhealthy') {
        return 'Unhealthy'; // Or some other error state
      } else {
        return 'Booting'; // Assume booting if running but not yet healthy
      }
    } else if (data.State.Status === 'exited') {
      return 'Offline';
    } else {
      return 'Unknown'; // Other Docker states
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
    let container = await getRedroidContainer();
    if (container) {
      const data = await container.inspect();
      if (data.State.Running) {
        return res.status(200).json({ message: 'Redroid is already running.', status: await getRedroidStatus() });
      }
      await container.start();
      return res.status(200).json({ message: 'Redroid started successfully.', status: await getRedroidStatus() });
    } else {
      // Create and start new container if it doesn't exist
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
    const container = await getRedroidContainer();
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
    const container = await getRedroidContainer();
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
    // Respond immediately to the client to indicate initiation, then perform the long-running task
    res.status(202).json({ message: 'Redroid reset initiated. This may take a moment.', status: 'Resetting' });

    const container = await getRedroidContainer();
    if (container) {
      console.log('Stopping and removing existing Redroid container...');
      await container.stop().catch(err => console.warn('Error stopping container (may not be running):', err.message));
      await container.remove().catch(err => console.warn('Error removing container (may not exist):', err.message));
    }

    console.log('Removing existing Redroid volume...');
    const volume = docker.getVolume(REDROID_VOLUME_NAME);
    try {
      await volume.inspect();
      await volume.remove();
      console.log(`Volume ${REDROID_VOLUME_NAME} removed.`);
    } catch (error) {
      if (error.statusCode === 404) {
        console.warn(`Volume ${REDROID_VOLUME_NAME} not found, skipping removal.`);
      } else {
        console.error('Error removing volume:', error);
        throw error; // Re-throw if it's another error
      }
    }

    console.log('Creating new Redroid volume and starting new container...');
    await createAndStartRedroidContainer();

    // Wait for Redroid to boot and become healthy
    let status = 'Booting';
    let attempts = 0;
    const maxAttempts = 120; // Wait up to 10 minutes (120 * 5 seconds)
    while (status !== 'Running' && attempts < maxAttempts) {
      await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5 seconds
      status = await getRedroidStatus();
      console.log(`Redroid status during reset: ${status}`);
      attempts++;
    }

    if (status === 'Running') {
      console.log('Redroid reset complete and running.');
    } else {
      console.error('Redroid did not become running/healthy after reset within the expected time.');
    }

  } catch (error) {
    console.error('Error resetting Redroid:', error);
    // Log the error, but the initial 202 response has already been sent.
    // A more advanced solution would involve websockets to update client on reset progress/failure.
  }
});

async function createAndStartRedroidContainer() {
  // Ensure the volume exists
  try {
    await docker.getVolume(REDROID_VOLUME_NAME).inspect();
    console.log(`Volume ${REDROID_VOLUME_NAME} already exists.`);
  } catch (error) {
    if (error.statusCode === 404) {
      console.log(`Volume ${REDROID_VOLUME_NAME} not found, creating...`);
      await docker.createVolume({ name: REDROID_VOLUME_NAME });
      console.log(`Volume ${REDROID_VOLUME_NAME} created.`);
    } else {
      console.error('Error inspecting/creating volume:', error);
      throw error;
    }
  }

  console.log('Creating Redroid container...');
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
    Tty: true, // Allocate a pseudo-TTY
    OpenStdin: true, // Keep stdin open even if not attached
    Healthcheck: {
      Test: ['CMD-SHELL', 'ping -c 1 8.8.8.8 || exit 1'], // Basic network check. A more robust check would be 'adb shell getprop sys.boot_completed' or similar.
      Interval: 5000000000, // 5 seconds
      Timeout: 3000000000, // 3 seconds
      Retries: 3,
      StartPeriod: 5000000000, // 5 seconds
    },
  });

  await container.start();
  console.log(`Redroid container ${REDROID_CONTAINER_NAME} created and started.`);
  return container;
}

// Basic Healthcheck for the Node.js app
app.get('/health', (req, res) => {
  res.status(200).send('OK');
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).send('Something broke!');
});

app.listen(port, () => {
  console.log(`Server listening at http://localhost:${port}`);
});
