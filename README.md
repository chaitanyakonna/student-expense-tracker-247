# Student Expense Tracker 24/7 — Premium Full-Stack Project

## 1. Technology
- Frontend: HTML5, CSS3, Vanilla JavaScript
- Backend: Node.js 24 + Express.js
- Database: SQLite using Node.js built-in `node:sqlite`
- Authentication: password hashing with `crypto.scryptSync` + token sessions
- Architecture: REST API + single-page dashboard

## 2. Node.js requirement
Recommended: Node.js 24.x.

This project deliberately does NOT use `better-sqlite3`, so Visual Studio C++ Build Tools are not required.

## 3. Run
Open CMD in the folder containing `package.json`:

```bash
npm install
npm start
```

Open:

http://localhost:3000

## 4. Demo administrator
Email: `admin@247.local`
Password: `Admin@247`

Change this before real deployment.

## 5. Student account
Click "Create Account" on the login screen. Student accounts can manage only their own expenses.

## 6. Main features
- Student registration and login
- Admin login
- Secure password hashing
- Session tokens
- Add / edit / delete expenses
- Search and category filtering
- Floating draggable history windows
- Dashboard statistics
- Category analytics
- Monthly budget
- Multiple premium themes
- Admin user management
- Admin platform overview
- Responsive design
- SQLite persistence

## 7. Important project folders

```text
student-expense-tracker-247/
├── package.json
├── server.js
├── README.md
├── VIVA_GUIDE.md
└── public/
    ├── index.html
    ├── style.css
    └── app.js
```

## 8. Database
The first successful run creates:

`expense_tracker_247.db`

Do not delete it if you want to keep your data.

## 9. Reset the demo database
Stop the server with Ctrl+C, then delete:

`expense_tracker_247.db`

Start the server again. A clean database and default admin account will be created.


## New Features Added
- Budget threshold notifications at 50–100% (default 80%)
- Budget source tracking: Company Salary, PhonePe, Family Support, Scholarship, Part-time Work and Other
- Privacy-by-design admin panel: administrators cannot access personal expense records, salaries, budgets, budget sources or spending analytics
- Monthly spending trend data for analytics
- Budget coverage summary based on income sources
