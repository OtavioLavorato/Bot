// db.js
const mysql = require("mysql2/promise");

// Parse do URL: mysql://root:senha@host:porta/database
const connection = mysql.createPool({
  host: "shuttle.proxy.rlwy.net",
  user: "root",
  password: "jqXiAXQXXHpDdhRCtkCXGAIykuutbwQV", // coloque a senha real aqui
  database: "railway",
  port: 37195,
  waitForConnections: true,
  connectionLimit: 10,
});

module.exports = connection;
