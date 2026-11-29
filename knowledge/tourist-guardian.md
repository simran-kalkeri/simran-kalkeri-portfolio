---
id: tourist-guardian
title: TouristGuardian
visibility: public
repository: https://github.com/simran-kalkeri/tourist-guardian
status: complete
---

# TouristGuardian

## Summary
TouristGuardian is a full-stack tourist safety and incident response system built by a team for Smart India Hackathon (SIH). Tourists register with face verification and get an on-chain ID on a local Ethereum blockchain; their movement is tracked on a live map (simulated IoT updates every 5 seconds), they can raise an SOS, and admins and police see alerts, risk zones and analytics on dashboards. It combines a React web app, a React Native mobile app, a Node/Express + MongoDB backend, a Solidity smart contract, and a small Python ML service for safety scores and anomaly detection.

## Why Simran built it
TouristGuardian was built by Simran's team for Smart India Hackathon 2025, under a tourism theme in which using blockchain was a requirement. The team focused on tourist safety in remote or unfamiliar areas, where authorities often lack a verified identity, a last known location and a quick way to raise and track an incident. They wanted the project to show identity, live location, geofenced risk zones, SOS handling and incident reports working together in one system, with the blockchain keeping identity and SOS records tamper-evident.

## The problem
TouristGuardian addresses tourist safety in remote or unfamiliar areas, with seed locations in Northeast India such as Kaziranga, Tawang and Kohima. When a tourist goes missing or gets into trouble, authorities often lack a verified identity, a last known location and a quick way to raise and track an incident. The project tries to put identity, live location, geofenced risk zones, SOS handling and incident reports in one system, with identity records stored on a blockchain so they are tamper-evident.

## How it works
TouristGuardian handles a tourist's trip in these steps:
1. The tourist registers in the mobile app (name, Aadhaar or passport, trip dates, emergency contact, itinerary) and completes face verification with a photo; registration is refused without it. The blockchain registration job redacts the raw ID number and emergency contact and carries SHA-256 hashes instead, and the contract stores only a hash of the ID number.
2. The backend assigns a wallet from a pool and registers the tourist on the `TouristRegistry` smart contract through a transaction queue with retries.
3. Location updates arrive every 5 seconds from a server-side IoT simulation (or from the mobile app). Each update is checked against geofenced risk zones (circles or polygons stored in MongoDB); entering a high-risk zone creates a geofence alert.
4. An anomaly detector flags GPS dropouts, long inactivity, route deviation, speed anomalies and location anomalies, with a severity and confidence.
5. An SOS can be triggered from the app, by API, or by voice: a browser speech-recognition component listens for words like "help", "emergency" or "police".
6. Alerts reach the admin and police dashboards in real time over WebSockets. Police can work with electronic FIR (E-FIR) records with statuses from pending to closed, assigned to a police station.
7. Admins reset SOS states and can delete tourist records after the trip. The mobile app also shows nearby attractions fetched from OpenStreetMap's Overpass API.

## Architecture
TouristGuardian has five parts:
- `frontend/`: React with Tailwind and Leaflet. Admin dashboard, police dashboard, analytics (KPIs, density heatmap, SOS timeline), risk zone editor, wallet pool and transaction queue admin pages, a blockchain status banner, voice SOS, and a language selector.
- `mobile/`: a React Native app on Expo with registration (camera and gallery for face verification), a map screen and a recommendations screen.
- `backend/`: Node/Express with MongoDB (Mongoose). Services for geofencing, anomaly detection, IoT simulation, wallet pool, wallet queue, transaction queue, blockchain status and recommendations; JWT authentication with role checks (admin, police, tourism department); audit middleware for registrations, SOS events and access to personal data; a WebSocket server; and cron cleanup jobs.
- `contracts/` and `blockchain/`: the Solidity `TouristRegistry` contract (Solidity ^0.8.19), deployed with Truffle to a local Ganache chain, accessed from the backend with ethers.js.
- `ml/`: a Python FastAPI service on a local port with a LightGBM safety-score model and an anomaly detector, trained on synthetic data.

## Key design decisions
- TouristGuardian stores tourist identity and SOS state on a blockchain so records are tamper-evident, while keeping bulk and query-heavy data (locations, alerts, zones, E-FIRs) in MongoDB.
- Only hashes of sensitive fields such as the ID number and emergency contact are stored with the on-chain record, and contract read functions for all tourists are admin-only.
- A wallet pool and a transaction queue with retries were added so many registrations and SOS events don't fail on nonce clashes or a busy local chain.
- A local Ganache chain was chosen over a public testnet for speed and zero cost during the hackathon.
- Movement comes from an IoT simulation because real tracking devices were not available.
- Face verification is called through a backend proxy so the verification service's key stays on the server.
- The interface supports English and several Indian languages, including Hindi, Tamil, Punjabi, Telugu, Kannada and Assamese.

## Results and evaluation
TouristGuardian's recorded metrics are for the ML service, trained on synthetic data. The LightGBM safety score model (0-100) reached test RMSE 5.03, MAE 4.00 and R² 0.936. The anomaly detection models (Isolation Forest and One-Class SVM) were set to flag about 10% of records as outliers.
TouristGuardian's team qualified in the Smart India Hackathon 2025.
TouristGuardian addressed the Smart India Hackathon 2025 tourism-theme problem of smart tourist safety monitoring and incident response, where a blockchain-based digital ID for tourists was a requirement.

## Tech stack
- TouristGuardian's web frontend uses React, Tailwind CSS and Leaflet (maps, heatmaps).
- Mobile: React Native with Expo (camera, image picker, location, notifications).
- Backend: Node.js, Express, MongoDB with Mongoose, ws (WebSockets), node-cron, JWT auth, axios.
- Blockchain: Solidity, Truffle, Ganache, ethers.js.
- ML: Python, FastAPI, LightGBM, scikit-learn (Isolation Forest, One-Class SVM), pandas, NumPy.
- External data: OpenStreetMap Overpass API for nearby attractions; an external face verification service.
TouristGuardian verifies a tourist's identity by sending a live photo from the mobile app to a separate face-verification service through the backend; the service returns a match score, which is compared against a threshold before registration completes.

## Challenges
The hardest part of building TouristGuardian was keeping MongoDB and the blockchain in sync under a high volume of location updates and SOS events, which was solved by re-registering tourists missing on chain and adding a wallet pool and a transaction queue with retries.

- TouristGuardian's README troubleshooting notes describe several problems solved during the build: the admin wallet having 0 ETH when Ganache restarted with different keys, solved by a fixed development mnemonic; "could not decode result data" errors when the backend used a stale contract address or ABI after redeploying; and MongoDB duplicate-key errors from old unique indexes, fixed by dropping them on startup.
- Keeping MongoDB and the chain in sync: a tourist could exist in MongoDB but not on chain, so the backend re-registers them.
- High transaction volume from frequent location updates and SOS events led to the wallet pool and transaction queue.

## Next steps
TouristGuardian runs on a local development blockchain with simulated location data and ML models trained on synthetic data. Its README roadmap includes on-chain event indexing for analytics and an offline-first mobile client; WebSocket updates, geofencing and JWT role-based access from the same roadmap are already in the project. Further directions include deployment beyond the local chain, real tracking devices, and training the ML models on real-world data.

## Links
- Repository: https://github.com/simran-kalkeri/tourist-guardian

## Frequently asked questions
**What is TouristGuardian?**
A team project for Smart India Hackathon: a tourist safety system with on-chain tourist IDs, live location tracking, geofenced risk zones, SOS alerts, and admin and police dashboards.

**Why use a blockchain?**
To keep tourist identity and SOS records tamper-evident. It runs on a local Ganache chain via a Solidity contract; detailed data lives in MongoDB.

**Is the location tracking real?**
Movement comes from a server-side IoT simulation updating every 5 seconds, and the mobile app can also send locations.

**How can a tourist raise an SOS?**
From the app, through the API, or by voice: the web app listens for keywords such as "help", "emergency", "SOS" or "police".

**What does the ML part do?**
A FastAPI service gives a 0-100 safety score (LightGBM, test R² 0.936 on synthetic data) and flags anomalies like GPS dropouts, inactivity or route deviation.

**Is it deployed?**
It runs locally.

**Was it built alone?**
No, it was a team project for Smart India Hackathon.
