// db.js

require('dotenv').config();

const { Sequelize } = require('sequelize');

const DB_FILE = process.env.DB_NAME || 'geometry_db.sqlite'; 

// Инициализируем Sequelize для работы с SQLite
const sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: DB_FILE, // Путь к файлу базы данных
    logging: false
});

module.exports = sequelize;