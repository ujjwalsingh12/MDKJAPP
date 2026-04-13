# Setting Up on a New Machine

## Prerequisites

| Tool | Install |
|---|---|
| **Git** | https://git-scm.com |
| **Docker Desktop** | https://docs.docker.com/get-docker/ |

Make sure Docker Desktop is **running** before you start.

---

## First-Time Setup (3 steps)

### 1. Clone the repo

```bash
git clone <your-repo-url> MDKJAPP
cd MDKJAPP/gold-invoicing-app
```

### 2. Run the setup script

```bash
./setup.sh
```

It will ask which company to activate (rajsi or mdkj), then build and start everything automatically. The database schema loads on its own — no manual SQL steps needed.

> You can also skip the prompt: `./setup.sh rajsi`

### 3. Open the app

- **App (frontend + API):** http://localhost:5003
- **API health:** http://localhost:5003/api/queries/health

That's it.

---

## Day-to-Day Commands

```bash
# Start everything (builds frontend if dist/ doesn't exist)
./build-and-run.sh          # Mac/Linux
# build-and-run.bat         # Windows (double-click)

docker compose up -d        # start containers only (when dist/ already built)
docker compose down         # stop everything
./switch.sh rajsi           # switch to Rajsi Art Jewels
./switch.sh mdkj            # switch to MDKJ Jewellers
```

> **Note:** The frontend (React) is now served by Flask at port 5003.
> Port 5173 (Vite dev server) is no longer used in normal operation.

---

## Setting Up a Second Company Database

The setup script only initialises one company's database. To add the second:

```bash
docker exec -it gold_pg createdb -U postgres gold_db_mdkj
docker exec -i gold_pg psql -U postgres -d gold_db_mdkj < gold_db_dump.sql
./switch.sh mdkj
```

After that, `./switch.sh` handles all future switching with no extra steps.

---

## Troubleshooting

**Backend shows DB connection errors on first start**
The backend waits for Postgres to be healthy before starting (`healthcheck` + `depends_on` with `service_healthy`). If it still fails, restart it:
```bash
docker-compose restart backend
```

**Code changes to backend aren't reflected**
Flask doesn't auto-reload inside Docker. Restart the backend:
```bash
docker-compose restart backend
```

**Port already in use (5003 or 5432)**
Stop whatever is using that port, or change the port mapping in `docker-compose.yml`.

**Wipe everything and start fresh**
```bash
docker-compose down -v      # -v removes the pgdata volume (DELETES ALL DATA)
./setup.sh
```

---

## How the Auto Schema Load Works

`docker-compose.yml` mounts `gold_db_dump.sql` into the Postgres container at:
```
/docker-entrypoint-initdb.d/gold_db_dump.sql
```
Postgres automatically runs any `.sql` files in that directory the first time the data volume is created. On subsequent starts the volume already exists so the file is ignored — your data is safe.
