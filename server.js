// npm i express pg cors dotenv
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { Pool, types } = require('pg');

// Тип date (OID 1082) чтобы не было сдвига по часовым поясам
types.setTypeParser(1082, (v) => v);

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

// Защита: все маршруты /api требуют ключ
app.use('/api', (req, res, next) => {
  const key = req.get('x-api-key');
  if (!process.env.API_KEY || key !== process.env.API_KEY) {
    return res.status(401).json({ error: 'Неверный или отсутствует ключ доступа' });
  }
  next();
});

// Проверка и приведение входных данных
function parseBody(body) {
  const name = String(body.investors_name ?? '').trim();
  const to = String(body.invested_to ?? '').trim();
  const money = Number(body.invested_money);
  const date = String(body.invested_date ?? '').trim();
  if (!name || name.length > 50) return { error: 'investors_name: 1–50 символов' };
  if (!to || to.length > 50) return { error: 'invested_to: 1–50 символов' };
  if (!Number.isInteger(money) || money < 0) return { error: 'invested_money: целое число >= 0' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(Date.parse(date))) {
    return { error: 'invested_date: формат ГГГГ-ММ-ДД' };
  }
  return { name, to, money, date };
}

// Список
app.get(['/api/investments', '/api/data'], async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM investments ORDER BY investors_id');
    res.json(rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: err.message });
  }
});

// Одна запись
app.get('/api/investments/:id', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM investments WHERE investors_id = $1', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Не найдено' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: err.message });
  }
});

// Добавить 
app.post('/api/investments', async (req, res) => {
  const p = parseBody(req.body);
  if (p.error) return res.status(400).json({ error: p.error });
  try {
    const { rows } = await pool.query(
      `INSERT INTO investments (investors_id, investors_name, invested_money, invested_to, invested_date)
       VALUES ((SELECT COALESCE(MAX(investors_id), 0) + 1 FROM investments), $1, $2, $3, $4)
       RETURNING *`,
      [p.name, p.money, p.to, p.date]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: err.message });
  }
});

// Изменить
app.put('/api/investments/:id', async (req, res) => {
  const p = parseBody(req.body);
  if (p.error) return res.status(400).json({ error: p.error });
  try {
    const { rows } = await pool.query(
      `UPDATE investments
       SET investors_name = $1, invested_money = $2, invested_to = $3, invested_date = $4
       WHERE investors_id = $5 RETURNING *`,
      [p.name, p.money, p.to, p.date, req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Не найдено' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: err.message });
  }
});

// Удалить
app.delete('/api/investments/:id', async (req, res) => {
  try {
    const { rowCount } = await pool.query('DELETE FROM investments WHERE investors_id = $1', [req.params.id]);
    if (!rowCount) return res.status(404).json({ error: 'Не найдено' });
    res.status(204).end();
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: err.message });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Сервер запущен локально на порту ${port}`));