require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');

const app = express();
const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: Number(process.env.DB_PORT),
});

app.use(cors());
app.use(express.json());

app.use('/api', (req, res, next) => {
  const key = req.get('x-api-key');
  if (!process.env.API_KEY || key !== process.env.API_KEY) {
    return res.status(401).json({ error: 'Неверный или отсутствует ключ доступа' });
  }
  next();
});

function parseBody(body) {
  const name = String(body.investors_name ?? '').trim();
  const to = String(body.invested_to ?? '').trim();
  const money = Number(body.invested_money);
  if (!name || name.length > 50) return { error: 'investors_name: 1–50 символов' };
  if (!to || to.length > 50) return { error: 'invested_to: 1–50 символов' };
  if (!Number.isInteger(money) || money < 0) return { error: 'invested_money: целое число >= 0' };
  return { name, to, money };
}

app.get(['/api/investments', '/api/data'], async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM investments ORDER BY investors_id');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/investments/:id', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM investments WHERE investors_id = $1', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Не найдено' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/investments', async (req, res) => {
  const p = parseBody(req.body);
  if (p.error) return res.status(400).json({ error: p.error });
  try {
    const { rows } = await pool.query(
      `INSERT INTO investments (investors_id, investors_name, invested_money, invested_to)
       VALUES ((SELECT COALESCE(MAX(investors_id), 0) + 1 FROM investments), $1, $2, $3)
       RETURNING *`,
      [p.name, p.money, p.to]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/investments/:id', async (req, res) => {
  const p = parseBody(req.body);
  if (p.error) return res.status(400).json({ error: p.error });
  try {
    const { rows } = await pool.query(
      `UPDATE investments
       SET investors_name = $1, invested_money = $2, invested_to = $3
       WHERE investors_id = $4 RETURNING *`,
      [p.name, p.money, p.to, req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Не найдено' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/investments/:id', async (req, res) => {
  try {
    const { rowCount } = await pool.query('DELETE FROM investments WHERE investors_id = $1', [req.params.id]);
    if (!rowCount) return res.status(404).json({ error: 'Не найдено' });
    res.status(204).end();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Сервер запущен локально на порту ${port}`));
