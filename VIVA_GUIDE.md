# B.Tech Viva / Project Explanation Guide

## Project title
**Student Expense Tracker 24/7 — Premium Web Application**

## Problem statement
Students frequently record expenses informally and have difficulty understanding where their money goes. The application provides a centralized web-based workspace for recording, managing and analyzing student expenses.

## Objectives
1. Provide secure login for students and administrators.
2. Allow students to maintain personal expense records.
3. Calculate spending totals and monthly budget usage.
4. Provide category-wise analytics.
5. Give administrators an overview of registered students and platform expenses.
6. Store data persistently in SQLite.

## Modules

### Authentication module
- Student registration
- Student login
- Admin login
- Password hashing using Node's crypto module
- Token-based session authentication
- Logout

### Expense module
- Create
- Read
- Update
- Delete
- Search
- Category filter
- Date tracking
- Notes

### Analytics module
- Total spending
- Current-month spending
- Transaction count
- Category totals
- Monthly budget and usage

### Admin module
- Student count
- Total users
- Total transactions
- Platform spending
- Student list
- Delete student account
- View all expenses

### UI module
- Responsive layout
- Premium themes
- Floating draggable windows
- Dashboard cards
- Searchable history
- Dynamic page titles

## Architecture

```text
Browser
   |
   | HTTP / REST API
   v
Express.js Server
   |
   | SQL queries
   v
SQLite Database
```

## Why Node.js?
Node.js allows JavaScript to be used on the server and is efficient for event-driven web applications.

## Why Express?
Express provides routing, middleware and HTTP request/response handling with a small and simple API.

## Why SQLite?
SQLite is lightweight, serverless and stores the entire database in one file, which is convenient for a college project.

## Why not better-sqlite3?
This Node 24 version uses the built-in `node:sqlite` API. It avoids native compilation and the need for Visual Studio C++ Build Tools.

## What is CRUD?
CRUD means:
- Create
- Read
- Update
- Delete

The expense module implements all four operations.

## What is REST API?
The backend exposes HTTP endpoints such as:

- POST `/api/auth/login`
- POST `/api/auth/register`
- GET `/api/dashboard`
- GET `/api/expenses`
- POST `/api/expenses`
- PUT `/api/expenses/:id`
- DELETE `/api/expenses/:id`

## Database tables
### users
Stores student/admin accounts.

### sessions
Stores login tokens and expiry timestamps.

### expenses
Stores expense records and links each record to a user.

### budgets
Stores each student's monthly budget.

## Demo flow
1. Open `http://localhost:3000`.
2. Show the premium login screen.
3. Register a student.
4. Add 4–5 expenses.
5. Show dashboard totals.
6. Open Analytics.
7. Change monthly budget.
8. Open History Window.
9. Edit an expense.
10. Delete an expense.
11. Logout.
12. Login as admin using the demo admin credentials.
13. Open Admin Center.
14. Show students and platform statistics.

## Short viva answer
"My project is a full-stack Student Expense Tracker built with HTML, CSS and JavaScript on the frontend, Node.js and Express on the backend, and SQLite as the database. It supports student and admin authentication, CRUD operations for expenses, search and filtering, budget management, category analytics and an administrative dashboard. The Node 24 version uses the built-in node:sqlite API and password hashing through Node's crypto module."

## Future enhancements
- Cloud database
- Email notifications
- Receipt image upload
- AI-based spending suggestions
- Mobile application
- Multi-currency support
- Export to PDF/Excel
- Two-factor authentication
- Deployment to a cloud platform
