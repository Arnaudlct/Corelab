# Architecture

CoreLab has two applications that talk over HTTP:

- **client/**: the React front end (Vite). It shows the pages and calls the API with `fetch`.
- **server/**: the Express API. It checks who is connected (Better Auth), what they are allowed to do, and reads or writes the PostgreSQL database.

```
Browser ──► client (React, port 5173) ──fetch──► server (Express, port 3001) ──► PostgreSQL
                                                     │
                                                     └──► Gmail (Nodemailer): password and "new lesson" emails
```

## How a request goes through the server

1. `app.ts` sends the request to the router of its feature, e.g. `/api/lessons` → `lessonManagement.route.ts`.
2. `requireAuth` checks the session (401 if not logged in) and stores it in `res.locals.session`.
3. `requireRole([...])` checks the role (403 if the role is not allowed).
4. The handler (e.g. `lessonManagement.ts`) checks the data and the ownership (400 / 403 / 404), runs its SQL queries, and answers `{ message, datas }`.
5. Database errors go through `handleDatabaseError` (`lib/httpErrors.ts`), which turns a PostgreSQL error code into an HTTP status and a readable message.

## How a page talks to the server

1. A page (`client/src/features/...`) calls a function of `client/src/api/...`.
2. That function does **one** `fetch` and always answers `{ ok, message, datas }` (and `field` or `fields` for form errors), even when the server cannot be reached.
3. The page shows `datas` when `ok` is true, and the server's `message` otherwise.

The server chooses the messages; the front end only shows them.

## Root

| File | Role |
|---|---|
| `README.md` | Installation, configuration, how to run and test the project |
| `docs/ARCHITECTURE.md` | This file: the role of every file |
| `docs/API.md` | The list of the API routes and who can call them |
| `.gitignore` | Files never committed (`node_modules`, `.env`, `.env.test`, `dist`…) |

## Database: `config/database/`

Applied **in order**, on the development database and on the test database.

| File | Role |
|---|---|
| `001-corelab.sql` | The schema: classes, modules, lessons, QCM (`exams`, `mcq_questions`, `mcq_choices`), results (`result_exam`), progression (`lesson_progression`), start dates (`date_available`)… |
| `002-migration-betterAuth-08112026.sql` | Better Auth tables (`user`, `session`, `account`, `verification`) |
| `003-migration-betterAuth-08112026.sql` | Better Auth admin plugin columns (role, ban…) |
| `004-migration-linkBetterAuthTables-09112026.sql` | Removes the old `users` tables and links the CoreLab tables to the Better Auth `user` table |
| `005-migration-addClassDescription-15112026.sql` | Adds a description to classes |
| `006-migration-addLessonNotification-29112026.sql` | `lesson_notification` table: the "new lesson available" emails already sent (one per class and lesson). Marks the lessons already open as sent. |

---

## Server: `server/`

### Entry points

| File | Role |
|---|---|
| `server.ts` | Starts the Express app on port 3001 and starts the hourly "new lesson" email check |
| `app.ts` | Creates the Express app: JSON, CORS, Better Auth routes (`/api/auth/*`), mounts every feature router with `requireAuth`, global error handler (500) |
| `.env.exemple` | The list of environment variables to fill in `.env` and `.env.test` |
| `package.json` | Server dependencies and scripts (`npm test`) |
| `tsconfig.json` | TypeScript configuration |
| `vitest.config.ts` | Vitest configuration: setup file, test files run one at a time |

### `src/database/`

| File | Role |
|---|---|
| `db.ts` | The PostgreSQL connection pool (`pool.query(...)`), configured from `.env` |

### `src/lib/`

| File | Role |
|---|---|
| `auth.ts` | Better Auth configuration: email/password login (no public sign-up), sessions of 24 h, roles, and the hook that sends a "choose your password" email to every new account |
| `role.ts` | The three roles (`admin`, `teacher`, `student`) and their permissions, shared with the front end |
| `email.ts` | `sendEmail(to, subject, html)`: sends an email with Gmail. Does nothing during the tests |
| `httpErrors.ts` | `sendError(res, status, message, field?)` and `handleDatabaseError`: clear error answers for the client |

### `src/middlewares/`

| File | Role |
|---|---|
| `requireAuth.middlewares.ts` | 401 if there is no valid session; otherwise stores it in `res.locals.session` |
| `requireRole.middlewares.ts` | `requireRole(["teacher"])`: 403 if the connected user does not have one of these roles |

### `src/script/`

| File | Role |
|---|---|
| `adminInscription.ts` | Creates the first admin account from `ADMIN_EMAIL` and `ADMIN_PASSWORD` (`node src/script/adminInscription.ts`) |

### `src/features/users/`: students and teachers accounts

| File | Role |
|---|---|
| `studentManagement.routes.ts` | Routes `/api/students` (teacher only, set in `app.ts`) |
| `studentManagement.ts` | Register one student, import a list of students (each line checked and reported), list the students |
| `teacherManagement.route.ts` | Routes `/api/teachers` (admin only, set in `app.ts`) |
| `teacherManagement.ts` | List the teachers |

### `src/features/class/`: classes

| File | Role |
|---|---|
| `classManagement.route.ts` | Routes `/api/class/Management` |
| `classManagement.ts` | Teacher: create, list, read and edit their classes; enroll and unenroll students; assign their own modules to a class and remove them. Student: list their classes with their teacher and modules |

### `src/features/modules/`: modules and the student view

| File | Role |
|---|---|
| `modules.routes.ts` | Routes `/api/modules` (teacher only) |
| `modules.controller.ts` | Reads the request, calls the service, turns its errors into 400 / 403 / 404 / 409 |
| `modules.services.ts` | SQL of the modules: list (all teachers see every module), read, create, edit and delete (author only, not if it has lessons) |
| `modules.validation.ts` | Checks the module form (title required, max 200 characters; description max 2000) |
| `modules.types.ts` | TypeScript types of a module and of the connected user |
| `studentModules.route.ts` | Routes `/api/student/modules` (student only), including the QCM routes of `studentExam.ts` |
| `studentModules.ts` | Student view: My modules, read a lesson, mark it as completed. `lessonStates` computes for each lesson: completed, has a QCM, QCM passed or failed, opening date, unlocked. `findUnlockedLesson` answers 403 if the lesson is locked or not open yet |

### `src/features/lessons/`: lessons (teacher)

| File | Role |
|---|---|
| `lessonManagement.route.ts` | Routes `/api/lessons` (teacher only) |
| `lessonManagement.ts` | List the lessons of a module (with their QCM and their start date in each class), import an HTML page as a lesson, read a lesson and its QCM, edit the title and content, delete a lesson (not if students already have results) |
| `lessons.sanitize.ts` | `cleanHtml`: removes scripts and dangerous attributes from the HTML; `extractTitle`: reads the `<title>` of the page |

### `src/features/exam-import/`: QCM import

| File | Role |
|---|---|
| `examImport.route.ts` | Route `/api/exam-import` (teacher only) |
| `examImport.ts` | Checks each line of the CSV (2 to 8 choices, at least one right answer…), then saves the QCM in one transaction. All or nothing. A QCM already taken by students cannot be replaced |

### `src/features/exam-threshold/`: pass mark and taking a QCM

| File | Role |
|---|---|
| `threshold.ts` | Pure rules: score in % (rounded down), passed or not, minimum number of right answers |
| `studentExam.ts` | Student: get the questions of a QCM (without the right answers) and submit the answers. The server grades, stores every attempt, and refuses a QCM already passed (409) |
| `thresholdUpdate.route.ts` | Routes `/api/exam-threshold` (teacher only) |
| `thresholdUpdate.ts` | Read and change the pass mark of a QCM. Passing is always computed with the current pass mark, so a change can unlock or lock lessons again |

### `src/features/lesson-dates/`: start dates and emails

| File | Role |
|---|---|
| `lessonDates.route.ts` | Routes `/api/lesson-dates` (teacher only) |
| `lessonDates.ts` | Set (POST), change (PUT) or remove (DELETE) the start date of a lesson for one class (table `date_available`) |
| `lessonNotifications.ts` | Every hour (and at startup), emails the students of a class when one of its lessons opens. `lesson_notification` remembers the emails already sent |

### `src/features/class-results/`: students' results

| File | Role |
|---|---|
| `classResults.route.ts` | Route `/api/class-results` (teacher only)  |
| `classResults.ts` | For a class and one of its modules: each student's average (best score of each QCM), failed attempts and validated lessons, sorted with the students who need help first |

### `tests/`

| File | Role |
|---|---|
| `setup.ts` | Loads `.env.test` and refuses to run if the database name does not end with `test_db` |
| `common.ts` | Shared helpers: Better Auth test accounts, fake session (`loginAs`, `appWithSession`), insert and delete test data |
| `auth/auth.test.ts`, `auth.helpers.ts` | Login, sessions |
| `users/studentManagement.test.ts`, `studentRoutes.test.ts`, `teacherManagement.test.ts`, `users.helpers.ts` | Student registration and import, teacher registration, who can call these routes |
| `class/classManagement.test.ts`, `classModules.test.ts`, `class.helpers.ts` | Classes, enrollment, modules of a class |
| `modules/modules.test.ts`, `modules-validation.test.ts`, `studentModules.test.ts`, `modules.helpers.ts` | Modules CRUD, module form checks, student view (order, start dates, failed QCM) |
| `lessons/lessonManagement.test.ts`, `lessonSanitize.test.ts`, `lessons.helpers.ts` | Lesson routes, HTML cleaning |
| `exam-import/examImport.test.ts`, `examImport.helpers.ts` | QCM import |
| `exam-threshold/threshold.test.ts`, `studentExam.test.ts`, `thresholdUpdate.test.ts`, helpers | Pass mark rules, taking a QCM, changing the pass mark |
| `lesson-dates/lessonDates.test.ts`, `lessonNotifications.test.ts`, `lessonDates.helpers.ts` | Start date routes, "new lesson" emails (with a fake send function) |
| `class-results/classResults.test.ts`, `classResults.helpers.ts` | Class results route |
| `lib/httpErrors.test.ts` | PostgreSQL error code → HTTP status |

---

## Client: `client/`

### Configuration

| File | Role |
|---|---|
| `.env.exemple` | The variable to fill in `client/.env`: `VITE_API_SERVER`, the server address |
| `index.html` | The HTML page that loads the React app |
| `package.json` | Front-end dependencies and scripts (`npm run dev`, `npm run build`, `npm run lint`) |
| `vite.config.ts` | Vite configuration |
| `eslint.config.js` | Lint rules |
| `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json` | TypeScript configuration |
| `README.md` | The default Vite template README |

### `public/`

| File | Role |
|---|---|
| `corelab-mascot.svg` | The green CoreLab bat mascot (login page, QCM success screen) |
| `corelab-bat.svg` | The white mascot of the menu |
| `exemple-lecon.html`, `exemple-lecon-maths.html` | Example lessons to import |
| `exemple-qcm-osi.csv`, `modele-qcm.csv` | Example QCM and empty QCM template |
| `studentImportationExemple.csv` | Example list of students to import |

### `src/`

| File | Role |
|---|---|
| `main.tsx` | Starts React with the router and the global CSS |
| `App.tsx` | Every route of the app, each one protected by `ProtectedRouteSession` with its allowed roles |

### `src/lib/`

| File | Role |
|---|---|
| `authClient.ts` | Better Auth client: login, logout, session (`authClient.useSession()`) |

### `src/api/`: calls to the server

Each function does one `fetch` and answers `{ ok, message, datas }`.

| File | Role |
|---|---|
| `user.ts` | Students (register, import, list) and teachers (list) |
| `class.ts` | Classes, their students and their modules |
| `modules.ts` | Modules: list, create, edit, delete |
| `lessons.ts` | Lessons of a module (teacher): list, import, read, QCM preview, edit, delete |
| `exam.ts` | QCM import |
| `examThreshold.ts` | Read and change the pass mark  |
| `lessonDates.ts` | Set, change and remove a start date  |
| `studentModules.ts` | Student view: My modules, a lesson, complete it, get and submit a QCM. Also `isLessonValidated` and `frenchDate` |
| `classResults.ts` | Results of a class in a module |

### `src/components/`

| File | Role |
|---|---|
| `menu.tsx` | The side menu: links shown according to the role, logout |
| `guards/protectedSession.tsx` | Redirects to `/login` without a session, and to `/` if the role is not allowed |
| `loginLeft.tsx` | The left green block of the login pages |
| `header.tsx`, `footer.tsx` | Empty for now |

### `src/features/`: pages

| File | Role |
|---|---|
| `auth/loginForm.tsx` | Login page |
| `users/forgotPassword.tsx` | "Forgot password" page: sends the reset email |
| `users/resetPassword.tsx` | Choose a new password from the email link |
| `users/teacherManagement.tsx` | Admin: list and register teachers |
| `users/studentManegement.tsx` | Teacher: list and register students |
| `users/studentImportation.tsx` | Teacher: import a CSV of students, with a report per line |
| `home/home.tsx` | Home page `/`: shows the dashboard of the connected role |
| `home/adminDashboard.tsx` | Admin dashboard: welcome message and teacher management link |
| `home/teacherDashboard.tsx` | Teacher dashboard: classes, students, modules, shortcuts, list of classes |
| `home/studentDashboard.tsx` | Student dashboard: progress, next lesson, failed QCM, classes |
| `class/classManagement.tsx` | Teacher: list and create classes |
| `class/individualClassManagement.tsx` | Teacher: one class: edit it, enroll students, assign modules, see the results |
| `class/studentClasses.tsx` | Student: My classes |
| `class-results/classResults.tsx` | The results table of a class (pick a module, colored average) |
| `modules/modulesPage.tsx` | Teacher: list, create, edit and delete modules |
| `modules/moduleCard.tsx` | One module row of that list |
| `modules/moduleForm.tsx` | The module form (title, description), with the server's errors per field |
| `modules/studentModules.tsx` | Student: My modules, lessons in order, status (locked, to do, QCM failed, done), progress and next lesson |
| `modules/studentLesson.tsx` | Student: read a lesson (HTML cleaned with DOMPurify), mark it as completed, its QCM, previous and next lesson |
| `modules/studentExam.tsx` | Student: take a QCM, then the failure screen or the success screen |
| `modules/examSuccess.tsx` | QCM success screen: confetti, flying mascot around a trophy, score counting up, random encouragement |
| `lessons/lessonsPage.tsx` | Teacher: lessons of a module: import, preview, edit, delete, QCM import and preview, start dates per class |
| `lesson-dates/dateRow.tsx` | One class row of the "Start dates" panel: date field, save and remove buttons |
| `exam-import/examImport.tsx` | QCM import panel: reads the CSV, preview, report per line |
| `exam-threshold/examThreshold.tsx` | Page to change the pass mark of a QCM |

### `src/styles/`

| File | Role |
|---|---|
| `index.css` | **All the CSS of the app, in one file**, imported once in `main.tsx`. Its parts, in this order: student views (My modules, lesson page, QCM page, cards and progress bars reused by the dashboards), dashboards, modules page, class results and colored averages, failed QCM, QCM success screen and its animations, QCM import panel, lessons page of a module, start dates, and at the end the shared styles (style guide variables in `:root`, layout, menu, forms, buttons, side panels, tables, popups). The order matters: it is the order Vite used when the CSS was split into several files. |
