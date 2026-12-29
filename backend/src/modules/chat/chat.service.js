const { pool } = require('../../config/db');
const env = require('../../config/env');
const AppError = require('../../utils/appError');

const SAFE_SCHEMA = `
MySQL 8.4 schema (read-only analytics tables ONLY):
- suppliers(id INT, name VARCHAR, phone VARCHAR, email VARCHAR, created_at TIMESTAMP)
- products(id INT, sku VARCHAR, name VARCHAR, category VARCHAR, price DECIMAL, stock_qty INT, low_stock_threshold INT, supplier_id INT -> suppliers.id, is_active TINYINT(1), created_at TIMESTAMP, updated_at TIMESTAMP)
- orders(id INT, order_number VARCHAR, customer_name VARCHAR, status ENUM('pending','confirmed','delivered','cancelled'), total_amount DECIMAL, created_by INT, created_at TIMESTAMP, updated_at TIMESTAMP)
- order_items(id INT, order_id INT -> orders.id, product_id INT -> products.id, quantity INT, unit_price DECIMAL)
- inventory_transactions(id INT, product_id INT -> products.id, type ENUM('stock_in','stock_out','order_deduct','order_cancel'), quantity_change INT, notes VARCHAR, created_by INT, created_at TIMESTAMP)

Notes:
- Active products have products.is_active = 1.
- Low-stock products have products.stock_qty <= products.low_stock_threshold AND products.is_active = 1.
- Sales/revenue should normally exclude orders with status = 'cancelled'.
- Prices and totals are in INR.
`;

const FORBIDDEN_PATTERN =
  /\b(insert|update|delete|drop|alter|truncate|create|grant|revoke|replace|rename|call|execute|prepare|deallocate|set|show|describe|explain|load|outfile|dumpfile|information_schema|performance_schema|mysql|sys|users|password_hash|ai_chat_messages)\b/i;

function sanitizeSql(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    throw new AppError(422, 'Could not generate a SQL query for this question.');
  }

  let sql = rawText
    .replace(/^```(?:sql)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  // Strip a single trailing semicolon if present
  if (sql.endsWith(';')) {
    sql = sql.slice(0, -1).trim();
  }

  if (sql.includes(';') || sql.includes('--') || sql.includes('/*') || sql.includes('*/')) {
    throw new AppError(400, 'Generated query was rejected by safety checks (multiple statements or comments).');
  }

  if (!/^(select|with)\b/i.test(sql)) {
    throw new AppError(400, 'Only read-only SELECT queries are allowed.');
  }

  if (FORBIDDEN_PATTERN.test(sql)) {
    throw new AppError(400, 'Generated query referenced a restricted table or keyword.');
  }

  if (!/\blimit\s+\d+\b/i.test(sql)) {
    sql = `${sql} LIMIT 100`;
  }

  return sql;
}

async function callGemini(prompt, temperature = 0.1) {
  if (!env.gemini.apiKey) {
    throw new AppError(
      503,
      'Gemini API is not configured. Set GEMINI_API_KEY in your .env file and restart Docker Compose.'
    );
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    env.gemini.model
  )}:generateContent?key=${encodeURIComponent(env.gemini.apiKey)}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature },
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new AppError(
      502,
      `Gemini API error (${response.status}): ${errText ? errText.slice(0, 200) : 'request failed'}`
    );
  }

  const payload = await response.json();
  const text = payload?.candidates?.[0]?.content?.parts
    ?.map((part) => part.text || '')
    .join('')
    .trim();

  if (!text) {
    throw new AppError(502, 'Gemini API returned an empty response.');
  }
  return text;
}

async function askQuestion(userId, question) {
  const sqlPrompt = [
    'You are a MySQL 8.4 expert. Convert the user question into ONE safe, read-only SELECT query.',
    'Return ONLY the raw SQL query with no markdown fences, no explanation, and no trailing semicolon.',
    'Never query the users table, password_hash, or ai_chat_messages.',
    SAFE_SCHEMA,
    `User question: ${question}`,
  ].join('\n\n');

  const rawSql = await callGemini(sqlPrompt, 0);
  const safeSql = sanitizeSql(rawSql);

  let rows;
  try {
    const [queryRows] = await pool.query(safeSql);
    rows = Array.isArray(queryRows) ? queryRows : [];
  } catch (err) {
    throw new AppError(422, `Generated SQL failed to execute: ${err.message}`, {
      generated_sql: safeSql,
    });
  }

  const previewRows = rows.slice(0, 10);
  const answerPrompt = [
    'You are SmartStock Assistant, a concise inventory and order analyst.',
    'Answer the user question strictly from the query result JSON below.',
    'Use clear plain English (1-4 short sentences). Format INR currency nicely with ₹ if values are money.',
    `Question: ${question}`,
    `Row count: ${rows.length}`,
    `Query result (up to 10 rows): ${JSON.stringify(previewRows)}`,
  ].join('\n\n');

  const answer = await callGemini(answerPrompt, 0.2);

  const [insertResult] = await pool.query(
    `INSERT INTO ai_chat_messages
       (user_id, question, answer, generated_sql, row_count, result_preview)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [userId, question, answer, safeSql, rows.length, JSON.stringify(previewRows)]
  );

  return {
    id: insertResult.insertId,
    question,
    answer,
    generated_sql: safeSql,
    row_count: rows.length,
    result_preview: previewRows,
    created_at: new Date().toISOString(),
  };
}

async function getUserHistory(userId) {
  const [rows] = await pool.query(
    `SELECT
       id,
       question,
       answer,
       generated_sql,
       row_count,
       result_preview,
       created_at
     FROM ai_chat_messages
     WHERE user_id = ?
     ORDER BY created_at ASC, id ASC
     LIMIT 100`,
    [userId]
  );

  return rows.map((row) => ({
    ...row,
    result_preview:
      typeof row.result_preview === 'string'
        ? JSON.parse(row.result_preview)
        : row.result_preview || [],
  }));
}

async function clearUserHistory(userId) {
  const [result] = await pool.query('DELETE FROM ai_chat_messages WHERE user_id = ?', [userId]);
  return { deleted_count: result.affectedRows };
}

module.exports = {
  askQuestion,
  getUserHistory,
  clearUserHistory,
  sanitizeSql,
};
