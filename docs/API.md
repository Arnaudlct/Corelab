# API

The list of the API routes. The role of each file that handles them is in [ARCHITECTURE.md](ARCHITECTURE.md).

- The server listens on `http://localhost:3001`. Every route starts with `/api`.
- The session is a Better Auth cookie, sent with `credentials: "include"`.
- **401**: not logged in. **403**: wrong role, or not the owner (a teacher only works with their classes and their modules).
- Answers: `{ "datas": ... }` and/or `{ "message": "..." }`; errors are `{ "message": "...", "field"?: "..." }`.

## Authentication — `/api/auth/*` (Better Auth)

| Method | Route | Who | Role |
|---|---|---|---|
| POST | `/sign-in/email` | everyone | Log in |
| POST | `/sign-out` | logged in | Log out |
| GET | `/get-session` | logged in | The connected user |
| POST | `/request-password-reset` | everyone | Send the password reset email |
| POST | `/reset-password` | everyone | Choose a new password |
| POST | `/admin/create-user` | admin | Create a teacher account |

## Students and teachers

| Method | Route | Who | Role |
|---|---|---|---|
| POST | `/api/students/inscription` | teacher | Register one student |
| POST | `/api/students/import` | teacher | Import a list of students (CSV lines) |
| GET | `/api/students/list` | teacher | Every student |
| GET | `/api/teachers/list` | admin | Every teacher |

## Classes — `/api/class/Management`

| Method | Route | Who | Role |
|---|---|---|---|
| POST | `/creation` | teacher | Create a class |
| GET | `/list` | teacher | My classes, with their number of students |
| GET | `/list/:id` | teacher | One of my classes |
| PUT | `/modify/:id` | teacher | Rename a class |
| GET | `/listStudent/:id` | teacher | Students of a class |
| POST | `/studentregistration` | teacher | Enroll a student |
| DELETE | `/delete` | teacher | Unenroll a student |
| GET | `/listModule/:id` | teacher | Modules of a class |
| POST | `/moduleregistration` | teacher | Assign one of my modules to a class |
| DELETE | `/deleteModule` | teacher | Remove a module from a class |
| GET | `/student/list` | student | My classes, with their teacher and modules |

## Modules — `/api/modules`

| Method | Route | Who | Role |
|---|---|---|---|
| GET | `/` | teacher | Every module (`isOwner` tells which ones are mine) |
| GET | `/:id` | teacher | One module |
| POST | `/` | teacher | Create a module |
| PUT | `/:id` | teacher (author) | Edit a module |
| DELETE | `/:id` | teacher (author) | Delete a module without lessons |

## Lessons — `/api/lessons`

| Method | Route | Who | Role |
|---|---|---|---|
| GET | `/module/:id` | teacher (author) | Lessons of a module, with their QCM and start dates |
| POST | `/module/:id` | teacher (author) | Import an HTML page as a lesson |
| GET | `/:id` | teacher (author) | One lesson with its HTML |
| GET | `/:id/exam` | teacher (author) | Its QCM with the right answers |
| PUT | `/:id` | teacher (author) | Edit the title and content |
| DELETE | `/:id` | teacher (author) | Delete a lesson |

## QCM

| Method | Route | Who | Role |
|---|---|---|---|
| POST | `/api/exam-import/lessons/:id` | teacher (author) | Import or replace the QCM of a lesson |
| GET | `/api/exam-threshold/lesson/:id` | teacher (author) | Current pass mark |
| PUT | `/api/exam-threshold/lesson/:id` | teacher (author) | Change the pass mark |

## Start dates — `/api/lesson-dates`

| Method | Route | Who | Role |
|---|---|---|---|
| POST | `/class/:classId/lesson/:lessonId` | teacher | Set the start date of a lesson for a class |
| PUT | `/class/:classId/lesson/:lessonId` | teacher | Change it |
| DELETE | `/class/:classId/lesson/:lessonId` | teacher | Remove it (the lesson is open right away) |

## Class results — `/api/class-results`

| Method | Route | Who | Role |
|---|---|---|---|
| GET | `/class/:classId/module/:moduleId` | teacher | Students' results in a module, those who need help first |

## Student view — `/api/student/modules`

| Method | Route | Who | Role |
|---|---|---|---|
| GET | `/list` | student | My modules, with the state of each lesson |
| GET | `/lesson/:id` | student | Read a lesson (403 if locked or not open yet) |
| POST | `/lesson/:id/complete` | student | Mark it as completed |
| GET | `/lesson/:id/exam` | student | The QCM to take, without the right answers |
| POST | `/lesson/:id/exam` | student | Submit the answers: the server grades them |
