# United Transit 🚍

> A smart public transit routing application supporting multi-stop trip planning, real-time tracking, and customized itineraries.

## 📌 Project Overview
United Transit is a web-based capstone project designed to solve a common limitation in existing mapping tools: the inability to seamlessly plan and track multi-stop public transit journeys. Unlike traditional single-destination map apps, our system calculates integrated itineraries across multiple intermediate stops, helping students and daily commuters optimize their travel time.

---

## 🎯 Core Features 
* **Multi-Stop Trip Planning:** Enter a starting location, multiple intermediate stops, and a final destination to generate a complete, combined itinerary.
* **Leg-by-Leg Breakdown:** View estimated travel times, transit types (Bus, Train, Walk), and transfer details for each segment of the trip.
* **Flexible Route Management:** Easily add, remove, and reorder stops on the fly.
* **Text-Based Itinerary:** Clear, structured schedule view of the entire multi-destination commute.

---

## 🚀 Stretch Goals
* **Tier 1:**
  * Interactive map visualization of routes.
  * Alternative route options during disruptions.
  * Local storage for saved/bookmarked favorite trips.
* **Tier 2:**
  * Automatic stop-order optimization (Traveling Salesperson / routing heuristics).
  * Basic transit service alerts and delay notifications.

---

## 🛠️ Tech Stack
* **Frontend:** React (Responsive Web App)
* **Backend:** Node.js with Express
* **Database:** PostgreSQL
* **Transit Data:** Third-party transit / routing API
* **Version Control:** GitHub

---

## 📁 Repository Structure
* `frontend/` - React application
* `backend/` - Express API, PostgreSQL connection, and migrations
* `Documents/` - Project requirements, schedules, and action items

Backend setup and health-check instructions are available in [`backend/README.md`](backend/README.md).


```text
Untied-Transit/
├── frontend/                       # React frontend application
│   ├── public/                     # Static assets
│   ├── src/
│   │   ├── assets/                 # Images and icons
│   │   ├── components/             # Reusable UI components
│   │   ├── hooks/                  # Shared React hooks
│   │   ├── pages/                  # Application pages
│   │   ├── services/               # Express API requests
│   │   ├── types/                  # Shared data types
│   │   ├── utils/                  # Utility and localStorage functions
│   │   ├── App.jsx                 # Main application component
│   │   └── main.jsx                # React entry point
│   ├── package.json
│   └── vite.config.js
│
├── backend/                        # Node.js and Express backend
│   ├── migrations/                 # PostgreSQL database migrations
│   ├── src/
│   │   ├── config/                 # Environment configuration
│   │   ├── db/                     # PostgreSQL connection pool
│   │   ├── routes/                 # Express API routes
│   │   ├── scripts/                # Database utility scripts
│   │   ├── services/               # Backend business logic
│   │   ├── app.js                  # Express application setup
│   │   └── server.js               # Backend entry point
│   ├── test/                       # Backend automated tests
│   ├── .env.example                # Environment variable template
│   ├── package.json
│   └── README.md
│
├── Documents/                      # Requirements, schedules, and action items
├── .gitignore
└── README.md
```

---

## 🏗️ Development Approach
We are building this project iteratively to ensure a stable core before scaling:
1. **Phase 1 (Proof of Concept):** Get a basic `Start ➔ Destination` route working end-to-end between the frontend, backend, and external routing API.
2. **Phase 2 (Multi-Stop Expansion):** Scale the routing logic to handle `Start ➔ Stop 1 ➔ Stop 2 ➔ Final Destination` sequentially.
3. **Phase 3 (Refinement & Stretch Goals):** Implement UI enhancements, local bookmarks, and advanced filtering.

---

## 👥 Team Members & Responsibilities (Sorted Alphabetically)
* **Aaliyah Salat** - 
* **Avery Lyu** - 
* **Myles Lovsin-Lablans** - 
* **Wenjun Wei** - 
