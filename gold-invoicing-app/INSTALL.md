# Rajsi Art Jewels — Billing App Setup Guide

Follow these steps exactly. The whole process takes about 5–10 minutes.

---

## Step 1 — Install Docker Desktop

Docker is the only thing you need to install. It runs the entire app for you.

1. Go to: **https://www.docker.com/products/docker-desktop/**
2. Click **"Download for Mac"** (or Windows, depending on your machine)
3. Open the downloaded file and install it like any other app
4. Once installed, **open Docker Desktop** and wait until you see the whale icon in your menu bar / taskbar and it says **"Docker Desktop is running"**

> **Mac users:** After opening Docker Desktop, you may be asked to allow it in System Settings. Click Allow.
>
> **Windows users:** If asked to install WSL 2, follow the on-screen instructions and restart your computer.

---

## Step 2 — Download the App

You will receive a link or a ZIP file for the app. Download it and **unzip it** to a folder you can find easily, like your Desktop or Documents.

You should now have a folder called something like `gold-invoicing-app`.

---

## Step 3 — Open Terminal

**On Mac:**
- Press `Cmd + Space`, type **Terminal**, press Enter

**On Windows:**
- Press the Windows key, type **cmd**, press Enter

---

## Step 4 — Go to the App Folder

In the terminal, type the following (replace the path with wherever you saved the folder):

**Mac:**
```
cd ~/Desktop/gold-invoicing-app
```

**Windows:**
```
cd C:\Users\YourName\Desktop\gold-invoicing-app
```

Press Enter.

---

## Step 5 — Run the Setup

**Mac / Linux — paste this and press Enter:**
```
./setup.sh rajsi
```

**Windows (PowerShell) — paste this and press Enter:**
```
.\setup.ps1 rajsi
```

**Windows (Git Bash) — paste this and press Enter:**
```
bash setup.sh rajsi
```

The script will now:
- Build the app (takes 2–5 minutes the first time — you'll see text scrolling)
- Set up the database automatically
- Start everything

When you see this, it's done:

```
╔══════════════════════════════════════╗
║         Setup complete!              ║
╚══════════════════════════════════════╝
```

---

## Step 6 — Open the App

Open your browser (Chrome or Firefox recommended) and go to:

**http://localhost:5173**

The billing app will load. You're all set.

---

## Starting the App in the Future

You only need to run the setup once. From the next day onwards:

1. Make sure **Docker Desktop is open and running**
2. Open Terminal and go to the app folder (same as Step 4)
3. Run:
```
docker-compose up -d
```
4. Open your browser and go to **http://localhost:5173**

---

## Stopping the App

When you're done for the day, open Terminal in the app folder and run:
```
docker-compose down
```

This safely stops everything. Your data is always saved.

---

## Something Went Wrong?

**App not opening / blank screen**
- Make sure Docker Desktop is running (check the menu bar / taskbar)
- Wait 30 seconds after running `docker-compose up -d` and try again

**"Permission denied" when running setup.sh (Mac)**
- Run this first, then try again:
```
chmod +x setup.sh
./setup.sh rajsi
```

**"cannot be loaded because running scripts is disabled" (Windows PowerShell)**
- Run this once in PowerShell to allow scripts, then try again:
```
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

**Port already in use error**
- Another app is using the same ports. Restart your computer and try again.

**Anything else**
- Take a screenshot of the error and send it to your support contact.

---

*This app runs fully on your own computer. No internet connection is needed after setup.*
