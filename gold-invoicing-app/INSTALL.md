# Rajsi Art Jewels — Billing App Setup Guide

Follow these steps exactly. The whole process takes about 5–10 minutes.

---

## Option A — With Docker (recommended if Docker Desktop is already installed)

### Step 1 — Install Docker Desktop

Docker is the only thing you need to install. It runs the entire app for you.

1. Go to: **https://www.docker.com/products/docker-desktop/**
2. Click **"Download for Mac"** (or Windows, depending on your machine)
3. Open the downloaded file and install it like any other app
4. Once installed, **open Docker Desktop** and wait until you see the whale icon in your menu bar / taskbar and it says **"Docker Desktop is running"**

> **Mac users:** After opening Docker Desktop, you may be asked to allow it in System Settings. Click Allow.
>
> **Windows users:** If asked to install WSL 2, follow the on-screen instructions and restart your computer.

---

### Step 2 — Download the App

You will receive a link or a ZIP file for the app. Download it and **unzip it** to a folder you can find easily, like your Desktop or Documents.

You should now have a folder called something like `gold-invoicing-app`.

---

### Step 3 — Launch the App

**On Windows — double-click:**
```
build-and-run.bat
```

**On Mac — open Terminal in the app folder and run:**
```
./build-and-run.sh
```

The script will:
- Build the app interface (takes 2–5 minutes the first time)
- Start the database and server automatically
- Open the app in your browser

---

### Step 4 — Open the App

Your browser will open automatically. If it doesn't, go to:

**http://localhost:5003**

The billing app will load. You're all set.

---

### Starting the App in the Future

You only need to run `build-and-run` once. From the next day onwards:

1. Make sure **Docker Desktop is open and running**
2. Double-click **`build-and-run.bat`** (Windows) or run **`./build-and-run.sh`** (Mac)
3. Browser opens automatically to **http://localhost:5003**

---

### Stopping the App

Open Terminal in the app folder and run:
```
docker compose down
```

This safely stops everything. Your data is always saved.

---

## Option B — Without Docker (native Windows, no Docker needed)

See [Migration from docker to local.md](Migration%20from%20docker%20to%20local.md) — Phase 2 section for full instructions.

**Short version:**
1. Install PostgreSQL 15 for Windows
2. Install Python 3.11+ for Windows
3. Double-click `setup.bat` (one time only)
4. Double-click `start.bat` every day

App opens at **http://localhost:5003**. No Docker, no terminal needed.

---

## Something Went Wrong?

**App not opening / blank screen**
- Make sure Docker Desktop is running (check the menu bar / taskbar)
- Wait 30 seconds after running `build-and-run` and try again

**"Permission denied" when running build-and-run.sh (Mac)**
- Run this first, then try again:
```
chmod +x build-and-run.sh
./build-and-run.sh
```

**Port already in use error**
- Another app is using port 5003. Restart your computer and try again.

**Anything else**
- Take a screenshot of the error and send it to your support contact.

---

*This app runs fully on your own computer. No internet connection is needed after setup.*
