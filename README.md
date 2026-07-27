# Redroid Control Panel

A modern and responsive web-based control panel for managing Redroid instances, designed for easy deployment on platforms like Coolify.

## Features

- **Modern Glassmorphism UI**: A sleek, animated, and responsive user interface.
- **Redroid Status Monitoring**: Displays Redroid container status (Running, Booting, Offline).
- **Control Buttons**: Start, Stop, Restart, and Reset Android functionalities.
- **Progress Tracking**: Visual progress bar and steps for the Redroid reset operation.
- **Activity Logging**: Real-time log display for all operations.
- **Robust Backend**: Built with Node.js and Express, interacting directly with the Docker API.
- **Dockerized Deployment**: Optimized Dockerfile and `docker-compose.yml` for seamless integration with Coolify.
- **Health Checks**: Ensures reliable operation of both the panel and Redroid.

## Project Structure

```
.
├── docker-compose.yml
├── Dockerfile
├── package.json
├── server.js
├── public
│   ├── index.html
│   ├── style.css
│   └── app.js
└── README.md
```

## Technologies Used

- **Frontend**: HTML5, CSS3 (Glassmorphism, Animations, Responsive Design), JavaScript
- **Backend**: Node.js, Express.js, Dockerode (for Docker API interaction)
- **Containerization**: Docker, Docker Compose

## Getting Started

These instructions will get you a copy of the project up and running on your local machine for development and testing purposes. For deployment on Coolify, refer to the Coolify deployment section.

### Prerequisites

- Docker and Docker Compose installed.
- Node.js and npm (for local development/testing, not strictly needed for Docker deployment).

### Installation (Local Development)

1.  **Clone the repository:**
    ```bash
    git clone https://github.com/P-443/redroid-panel.git
    cd redroid-panel
    ```

2.  **Install Node.js dependencies:**
    ```bash
    npm install
    ```

3.  **Start the application:**
    ```bash
    npm start
    ```
    The panel will be accessible at `http://localhost:3000`.

### Deployment with Docker Compose

To run the application using Docker Compose (recommended for production and Coolify):

1.  **Build and run the Docker containers:**
    ```bash
    docker compose up --build -d
    ```

2.  **Access the panel:**
    Open your web browser and navigate to `http://localhost:3000`.

## Redroid Configuration

The `docker-compose.yml` file includes the Redroid service with the following configuration:

-   **Image**: `abing7k/redroid:a11_gapps_ndk_amd`
-   **Ports**: `5555` (for ADB connection)
-   **Devices**: `binder`, `hwbinder`, `vndbinder`, `tun`
-   **Capabilities**: `NET_ADMIN`
-   **Privileged**: `true`
-   **Volume**: `redroid_data` (for persistent Redroid data)

## API Endpoints

The backend exposes the following REST API endpoints:

-   `GET /api/status`: Get the current status of the Redroid container.
-   `POST /api/start`: Start the Redroid container.
-   `POST /api/stop`: Stop the Redroid container.
-   `POST /api/restart`: Restart the Redroid container.
-   `POST /api/reset`: Perform a full reset of the Redroid instance (stops, removes container and volume, creates new volume, and starts a new container).

## Coolify Deployment

This project is designed to be 100% compatible with Coolify. Simply add your GitHub repository to Coolify, and it will automatically detect the `Dockerfile` and `docker-compose.yml` for building and deployment. Ensure that Docker socket `/var/run/docker.sock` is accessible to the `panel` service in your Coolify setup for the Docker-in-Docker functionality.

## Error Handling & Logging

-   Comprehensive error handling is implemented in the backend.
-   Logging is provided to the console for both the Node.js application and Docker operations.
-   Frontend includes an activity log for user feedback.

## Healthcheck

Both `panel` and `redroid` services include Docker health checks to ensure their operational status.

## Contributing

Feel free to fork the repository, make improvements, and submit pull requests.

## License

This project is licensed under the MIT License - see the `LICENSE` file for details (if applicable, otherwise state MIT in package.json).
