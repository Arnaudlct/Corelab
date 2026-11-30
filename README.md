# Corelab project

Learning Management System (LMS) platform: teachers build modules of HTML lessons with QCM (multiple-choice quizzes), assign them to their classes, and follow their students' results. Students follow their lessons in order and take the QCM to unlock the next lesson.

More documentation:

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): the role of every file in the application
- [docs/API.md](docs/API.md): the list of the API routes and who can call them

## Features

### Admin
- Register teachers (Better Auth admin plugin). The first admin is created with a script (see [Create the admin account](#create-the-admin-account)).
- Dashboard: welcome message and a link to the teacher management page.

### Teacher
- **Students**: register one student or import a CSV file of students. Each new account receives an email to choose its password.
- **Classes**: create, rename and describe classes, enroll and unenroll students.
- **Modules**: create, edit and delete modules (all teachers can see every module, only the author can change it).
- **Assign modules to classes**: a teacher can only assign **their own** modules to **their own** classes.
- **Lessons**: import an HTML page as a lesson (the server cleans the HTML: no `<script>` is ever stored), preview it, edit its title and HTML content, delete it.
- **QCM**: import a QCM from a CSV file, preview it with the right answers, change its pass mark at any time.
- **Start dates**: set, change or remove the start date of each lesson, per class, from the module lessons page.
- **Class results**: on a class page, pick a module and see each student's QCM average, failed attempts and validated lessons. Students who need help come first, and the average is red (under 20 %), orange (20–50 %) or green.
- **Dashboard**: number of classes, students and modules, shortcuts, and the list of classes.

### Student
- **My classes** and **My modules**: the modules of their classes, with their lessons and progress.
- **Lessons unlock in order**: a lesson opens when every previous lesson of the module is completed and its QCM passed, and when its start date has arrived. The server checks it (403 otherwise).
- **QCM**: unlimited attempts until it is passed. The server grades it, the student never sees the right answers.
- **Celebration screen** when a QCM is passed: confetti, the CoreLab mascot flying around a trophy and a random encouragement.
- **Failed QCM**: shown in red ("QCM raté") in My modules and on the lesson page, with a "Réessayer le QCM" button.
- **Email** when a new lesson opens for their class (checked when the server starts, then every hour).
- **Dashboard**: progress, next lesson to do, failed QCM and classes.

## Prerequisites

Before cloning the repository, make sure the following tools are installed:

- **Git**: version 2.53.0
- **Node.js**: version 26.12.1, with **npm** version 11.20.0
- **PostgreSQL**: version 18.6

To verify:

```bash
git --version
node --version
npm --version
psql --version
```

## Tech Stack

| Category | Technology | Role |
| :---: | :---: | :--- |
| **Frontend** | React + TypeScript | Builds the user interface. |
| **Frontend** | Vite | Development server and build tool for the React app. |
| **Frontend** | React Router | Pages and navigation. |
| **Frontend** | DOMPurify | Cleans lesson HTML again before showing it in the browser. |
| **Frontend** | Papa Parse | Reads CSV files (students, QCM) in the browser. |
| **Backend** | Node.js + TypeScript | Runs the server. |
| **Backend** | Express | Handles API routes, requests and responses. |
| **Backend** | Better Auth | Login, sessions, roles (admin, teacher, student) and password reset. |
| **Backend** | sanitize-html | Cleans imported lesson HTML before storing it. |
| **Backend** | Nodemailer (Gmail) | Sends emails (password, new lesson available). |
| **Database** | PostgreSQL | Stores the data (users, classes, lessons, QCM, results…). |
| **Test** | Vitest + Supertest | Runs unit and integration tests; Supertest simulates requests to the API. |

## Clone the repository

```bash
git clone git@github.com:Miran-Tsoa/project-corelab.git
```

## Installation

After cloning the repository, run these commands:

```bash
cd project-corelab/client
npm install
cd ../server
npm install
```

## Database initialization

### 1. Start PostgreSQL

```bash
sudo systemctl start postgresql
```

### 2. Create a dedicated user and database

Connect as the PostgreSQL administrator

```bash
sudo -u postgres psql
```

Then create a user and a database owned by this user :

```sql
CREATE USER your_user WITH PASSWORD 'your_password';
CREATE DATABASE your_database OWNER your_user;
```

Type `\q` to exit.

### 3. Initialize the database schema

From the root of the repository, apply every file of `config/database/` **in order**:

```bash
psql -U your_user -d your_database -h localhost -f config/database/001-corelab.sql
psql -U your_user -d your_database -h localhost -f config/database/002-migration-betterAuth-08112026.sql
psql -U your_user -d your_database -h localhost -f config/database/003-migration-betterAuth-08112026.sql
psql -U your_user -d your_database -h localhost -f config/database/004-migration-linkBetterAuthTables-09112026.sql
psql -U your_user -d your_database -h localhost -f config/database/005-migration-addClassDescription-15112026.sql
psql -U your_user -d your_database -h localhost -f config/database/006-migration-addLessonNotification-29112026.sql
```

### 4. Check the installation

```bash
psql -U your_user -d your_database -h localhost
```

Then type `\dt` and you should see all the tables.

## Configuration

Copy `server/.env.exemple` to `server/.env` and fill in the values:

| Variable | Role |
|---|---|
| `BETTER_AUTH_SECRET` | Secret used by Better Auth to sign sessions. Generate it with `openssl rand -base64 32`. |
| `BETTER_AUTH_URL` | URL of the server, e.g. `http://localhost:3001`. |
| `CLIENT_ORIGIN` | URL of the front end, e.g. `http://localhost:5173`. Trusted by Better Auth, and used for the links in emails. (CORS is set to `http://localhost:5173` in `app.ts`.) |
| `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_NAME` | PostgreSQL connection. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | The first admin account, created by the script below. |
| `SMTP_USER`, `SMTP_PASS` | Gmail account used to send emails (use a Gmail **app password**). |

Then copy `client/.env.exemple` to `client/.env`: it holds `VITE_API_SERVER`, the server address without `http://` (e.g. `localhost:3001`).

## Create the admin account

From the `server/` folder, once `.env` is filled in:

```bash
node src/script/adminInscription.ts
```

The admin can then log in and register the teachers.

## Run the application

Start the server (port 3001), from the `server/` folder:

```bash
node server.ts
```

Start the front end (port 5173), from the `client/` folder:

```bash
npm run dev
```

Then open http://localhost:5173.

### Example files

`client/public/` contains files to try the imports:

| File | Use |
|---|---|
| `exemple-lecon.html` | A lesson about the OSI model, to import as a lesson |
| `exemple-lecon-maths.html` | A lesson about the Pythagorean theorem, to import as a lesson |
| `exemple-qcm-osi.csv` | A 10-question QCM about the OSI model |
| `modele-qcm.csv` | An empty QCM template (`question;A;B;C;D;reponses`) |
| `studentImportationExemple.csv` | A list of students to import (`name,email`) |

## Project Structure

```
project-corelab/
├── client/                  # Frontend (React + Vite)
│   ├── public/              # Mascot images and example files to import
│   └── src/
│       ├── api/             # One file per feature: the fetch calls to the server
│       ├── components/      # Shared UI components (menu, route guard…)
│       ├── features/        # One folder per feature: the pages and their components
│       ├── lib/             # Better Auth client
│       └── styles/          # index.css: all the CSS, with the style guide variables
├── server/                  # Backend (Node.js + Express)
│   ├── src/
│   │   ├── database/        # PostgreSQL connection pool
│   │   ├── features/        # One folder per feature: routes and their handlers
│   │   ├── lib/             # Better Auth, emails, roles, error helpers
│   │   ├── middlewares/     # Shared checks: authentication, roles
│   │   └── script/          # One-off scripts (create the admin)
│   └── tests/               # Integration tests, one folder per feature
├── config/database/         # SQL schema and migrations, applied in order
├── docs/                    # Architecture and API documentation
└── README.md
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the role of every file.

## Tests

The server uses **Vitest** (test runner and assertions) and **Supertest** (HTTP requests sent to the Express app without starting the server). Tests check the HTTP status codes of the routes.

### 1. Create the test database

Tests run against a **separate database**, never the development one.
The database name **must end with `test_db`** (e.g. `corelabtest_db`): `tests/setup.ts` refuses to run otherwise, so the cleanup steps can never delete development data.

```sql
CREATE DATABASE corelabtest_db;
```

Then apply the migrations to it, **in the same order** as the development database: 001 to 006.

### 2. Create `server/.env.test`

Copy `server/.env.exemple` to `server/.env.test` and fill in the values.
It needs the same variables as `.env`, with:

- the database name pointing to the test database
- its **own** `BETTER_AUTH_SECRET`, generated with `openssl rand -base64 32`
- `CLIENT_ORIGIN` set to the front-end origin

No email is ever sent during the tests: `sendEmail` does nothing when Vitest is running.

### 3. Run the tests

From the `server/` folder:

```bash
npm test             # run all tests once
npm run test:watch   # re-run tests on every file change
```

### How it works

| File | Role |
|---|---|
| `vitest.config.ts` | Vitest configuration: loads the setup file, runs test files one at a time (they share one database) |
| `tests/setup.ts` | Runs before each test file: loads `.env.test` and checks the database name |
| `tests/common.ts` | Shared helpers: test accounts, fake session (`loginAs` + `appWithSession`), inserting classes, modules, lessons |
| `tests/<feature>/*.helpers.ts` | Helpers used only by the tests of that folder |
| `tests/<feature>/*.test.ts` | The tests. Each file must close the pool in `afterAll` (`await pool.end()`), otherwise Vitest never exits |
