\# Smart Library Silent Monitoring System



A smart monitoring system designed to monitor noise levels and activity in library silent zones using ESP32 and multiple sensors.



\## Features



\- Real-time sensor monitoring

\- Noise level detection

\- Motion detection using PIR sensor

\- Distance measurement using ultrasonic sensor

\- Automatic disturbance alerts

\- Live dashboard updates using Socket.IO

\- Historical sensor data, alerts and activity logs

\- Login system with role-based demo accounts

\- SQLite database for storing monitoring data



\## Technologies Used



\*\*Frontend:\*\* HTML, CSS, JavaScript, Chart.js



\*\*Backend:\*\* Node.js, Express.js, Socket.IO



\*\*Database:\*\* SQLite



\*\*Hardware:\*\* ESP32, KY-038 Sound Sensor, PIR Sensor, HC-SR04 Ultrasonic Sensor, MPU6050



\## Project Structure



\- `backend/` – Server, database and API routes

\- `frontend/` – Dashboard, login page, CSS and JavaScript

\- `hardware/` – ESP32 controller code

\- `sensors\_photoes/` – Sensor images and working demonstration

\- `start.bat` – Windows startup script



\## Installation and Setup



1\. Clone this repository:



&#x20;  ```bash

&#x20;  git clone YOUR\_REPOSITORY\_URL

&#x20;  ```



2\. Open the project folder:



&#x20;  ```bash

&#x20;  cd Software

&#x20;  ```



3\. Install dependencies:



&#x20;  ```bash

&#x20;  npm install

&#x20;  ```



4\. Configure ESP32 Wi-Fi settings:



&#x20;  - Navigate to `hardware/esp32\_robot\_controller/`.

&#x20;  - Copy `secrets.example.h` and rename the copy to `secrets.h`.

&#x20;  - Add your Wi-Fi name, password and local server IP in `secrets.h`.



5\. Start the backend:



&#x20;  ```bash

&#x20;  npm start

&#x20;  ```



6\. Open the application:



&#x20;  `http://localhost:3000/login.html`



\## Demo Login Credentials



| Username | Password | Role |

|---|---|---|

| admin | 1234 | Administrator |

| jane | 1234 | Staff |

| guard | 1234 | Viewer |



These are sample credentials for local demonstration only.



\## Hardware Configuration



Make sure the ESP32 and computer are connected to the same Wi-Fi network. Configure the correct local server IP and Wi-Fi credentials in `secrets.h`.



\## Note



This project is developed for academic and demonstration purposes. It is not intended as a production-ready security system.

