const express = require("express");
const cors = require("cors");
const { Pool } = require("pg");

const app = express();
const PORT = 3000;

const pool = new Pool({
  host: "localhost",
  user: "postgres",
  password: "postgres",
  database: "joyas",
  port: 5432,
  allowExitOnIdle: true,
});

app.use(cors());
app.use(express.json());

// Middleware de logging
app.use((req, res, next) => {
  console.log(`[${req.method}] ${req.path}`);
  next();
});

// GET /joyas
app.get("/joyas", async (req, res) => {
  try {
    const limits = parseInt(req.query.limits) || 10;
    const page = parseInt(req.query.page) || 1;
    const offset = (page - 1) * limits;
    const order_by = req.query.order_by;

    let orderClause = "ORDER BY id ASC";
    if (order_by) {
      const [campo, direccion] = order_by.split("_");
      const allowedFields = ["id", "nombre", "categoria", "metal", "precio", "stock"];
      const allowedDirections = ["ASC", "DESC"];
      if (allowedFields.includes(campo) && allowedDirections.includes(direccion)) {
        orderClause = `ORDER BY ${campo} ${direccion}`;
      }
    }

    const { rows: joyas } = await pool.query(
      `SELECT * FROM inventario ${orderClause} LIMIT $1 OFFSET $2`,
      [limits, offset]
    );

    const { rows: totals } = await pool.query(
      "SELECT COUNT(*) AS total, SUM(stock) AS stock FROM inventario"
    );

    const response = {
      totalJoyas: parseInt(totals[0].total),
      stockTotal: parseInt(totals[0].stock),
      results: joyas.map((j) => ({
        name: j.nombre,
        href: `/joyas/joya/${j.id}`,
      })),
    };

    res.json(response);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error al obtener las joyas" });
  }
});

// GET /joyas/filtros
app.get("/joyas/filtros", async (req, res) => {
  try {
    const { precio_min, precio_max, categoria, metal } = req.query;

    const conditions = [];
    const values = [];

    if (precio_min) {
      values.push(precio_min);
      conditions.push(`precio >= $${values.length}`);
    }
    if (precio_max) {
      values.push(precio_max);
      conditions.push(`precio <= $${values.length}`);
    }
    if (categoria) {
      values.push(categoria);
      conditions.push(`categoria = $${values.length}`);
    }
    if (metal) {
      values.push(metal);
      conditions.push(`metal = $${values.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const { rows } = await pool.query(
      `SELECT * FROM inventario ${whereClause}`,
      values
    );

    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error al filtrar las joyas" });
  }
});

app.listen(PORT, () => {
  console.log(`Servidor escuchando en http://localhost:${PORT}`);
});
