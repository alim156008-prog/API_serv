# Investments API

REST API built with Node.js (Express) for tracking investments. Data is stored in PostgreSQL.
Client: a Flutter mobile app (separate repository, `investments-app`).

## Features

- Full CRUD operations on records: list, view, create, update, delete
- All `/api` routes protected by an access key (`x-api-key` header)
- Input validation and parameterized SQL queries
- Settings and passwords are read from `.env`, which is never committed

## Tech stack

Node.js, Express, `pg` (PostgreSQL), `cors`, `dotenv`.

## Requirements

- Node.js 18+
- PostgreSQL
- (to reach the server from a phone) [ngrok](https://ngrok.com/) or any other way to expose the server port

## Database

Table `investments` in database `DB_2`:

| Column           | Type                 | Description                          |
|------------------|----------------------|--------------------------------------|
| `investors_id`   | integer, PRIMARY KEY | Record ID                            |
| `investors_name` | varchar              | Investor name (up to 50 characters)  |
| `invested_money` | integer              | Investment amount                    |
| `invested_to`    | varchar              | Invested in (up to 50 characters)    |
| `invested_date`  | date, NOT NULL       | Investment date                      |

The date column is added by the `add_dates.sql` script. It fills existing records with random dates from 2022 to 2026, which is suitable for test data.

## Installation and running

```bash
npm install
cp .env.example .env     # on Windows: copy .env.example .env
```

Fill in `.env`:

```
DB_USER=postgres
DB_HOST=localhost
DB_NAME=DB_2
DB_PASSWORD=your_postgres_password
DB_PORT=5432
PORT=3000
API_KEY=a_long_random_key
```

You can generate a key with:

```bash
node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"
```

Start the server:

```bash
node server.js
```

If the server needs to be reachable from outside (for example, from a phone), run this in a second terminal:

```bash
ngrok http 3000
```

Put the address from the `Forwarding` line into the app settings.

## API

Every request requires the header `x-api-key: <your key>`. Without it the server responds with `401`.
Data format: JSON. Dates are sent as `YYYY-MM-DD` strings.

| Method | Path                    | Description     |
|--------|-------------------------|-----------------|
| GET    | `/api/investments`      | List records    |
| GET    | `/api/investments/:id`  | Get one record  |
| POST   | `/api/investments`      | Create a record |
| PUT    | `/api/investments/:id`  | Update a record |
| DELETE | `/api/investments/:id`  | Delete a record |

Example body for POST and PUT:

```json
{
  "investors_name": "Ivan Ivanov",
  "invested_money": 1500000,
  "invested_to": "TechCorp",
  "invested_date": "2025-03-14"
}
```

Example request:

```bash
curl -H "x-api-key: YOUR_KEY" http://localhost:3000/api/investments
```

Response codes: `200` and `201` success, `204` deleted, `400` invalid data, `401` missing or wrong key, `404` record not found, `500` server error.

## Security

- Do not publish `.env` (it is listed in `.gitignore`) and do not share the key in plain text.
- The key protects against casual visitors but is not a replacement for user authentication. If other people will use the app, consider adding login with a username and password.
- If the key has been exposed, generate a new one and update it in `.env` and in the app.

## Ideas for further development

- User authentication and roles
- Moving statistics into SQL queries for large tables
- Linking to a other table
- Deploying to permanent hosting instead of ngrok
