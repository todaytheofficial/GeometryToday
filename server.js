// server.js (Финальная версия для Sequelize/SQLite)

require('dotenv').config();
const express = require('express');
const bcrypt = require('bcrypt');
const path = require('path');
const sequelize = require('./db'); 
const User = require('./userModel'); 

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// --- Хелпер для форматирования данных пользователя ---
// Получает объект Sequelize и форматирует его для отправки клиенту
const formatUserData = (user) => {
    // Используем user.get() для получения чистых значений (включая геттеры/сеттеры)
    const data = user.get({ plain: true }); 
    
    return {
        username: data.username,
        stats: {
            diamonds: data.diamonds,
            coins: data.coins
        },
        // Массивы уже правильно преобразованы геттерами в userModel.js
        currentSkin: data.currentSkin,
        currentColor: data.currentColor,
        currentStroke: data.currentStroke,
        currentShipSkin: data.currentShipSkin,
        unlockedSkins: data.unlockedSkins,
        unlockedColors: data.unlockedColors,
        unlockedStrokes: data.unlockedStrokes,
        unlockedShipSkins: data.unlockedShipSkins,
        isAdmin: data.isAdmin
    };
};

// --- API Эндпоинты ---

// 1. АВТОРИЗАЦИЯ И РЕГИСТРАЦИЯ
app.post('/api/auth/login', async (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) {
        return res.status(400).json({ message: 'Введите имя пользователя и пароль.' });
    }
    
    try {
        let user = await User.findOne({ where: { username } });

        if (user) {
            // Вход
            const isMatch = await bcrypt.compare(password, user.password);
            if (!isMatch) {
                return res.status(401).json({ message: 'Неверное имя пользователя или пароль.' });
            }
            return res.json(formatUserData(user));
        } else {
            // Регистрация
            const hashedPassword = await bcrypt.hash(password, 10);
            const newUser = await User.create({
                username,
                password: hashedPassword,
                // isAdmin: false по умолчанию
            });
            return res.status(201).json(formatUserData(newUser));
        }

    } catch (err) {
        if (err.name === 'SequelizeUniqueConstraintError') {
             return res.status(409).json({ message: 'Пользователь с таким именем уже существует.' });
        }
        console.error("Auth error:", err);
        res.status(500).json({ message: 'Ошибка сервера.' });
    }
});


// 2. ЛИДЕРБОРД
app.get('/api/leaderboard', async (req, res) => {
    try {
        const topPlayers = await User.findAll({
            attributes: ['username', 'diamonds', 'coins'],
            order: [
                ['diamonds', 'DESC'], 
                ['coins', 'DESC']
            ], 
            limit: 10
        });

        // В Sequelize статистика хранится как отдельные поля, а не вложенный объект 'stats'
        const formattedPlayers = topPlayers.map(p => ({
            username: p.username,
            diamonds: p.diamonds,
            coins: p.coins
        }));
        
        res.json(formattedPlayers);
    } catch (err) {
        console.error("Leaderboard error:", err);
        res.status(500).json({ message: 'Ошибка загрузки лидерборда.' });
    }
});

// 3. АДМИН-ФУНКЦИИ (Выдача алмазов)
app.post('/api/admin/give-diamonds', async (req, res) => {
    const { targetUsername, amount } = req.body;
    const adminUsername = req.headers['x-admin-user']; 
    
    if (adminUsername !== 'Today_Idk') {
        return res.status(403).json({ message: 'Доступ запрещен.' });
    }

    try {
        const user = await User.findOne({ where: { username: targetUsername } });
        if (!user) {
            return res.status(404).json({ message: 'Пользователь не найден.' });
        }
        
        // Обновляем напрямую поле
        user.diamonds += amount;
        await user.save();

        res.json({ message: `Выдано ${amount} 💎 пользователю ${targetUsername}` });

    } catch (err) {
        console.error("Admin error:", err);
        res.status(500).json({ message: 'Ошибка сервера при выдаче алмазов.' });
    }
});


// 4. ОБНОВЛЕНИЕ ДАННЫХ ИГРОКА (Скины/Статистика)
app.post('/api/user/update', async (req, res) => {
    const { username, updates } = req.body;
    if (!username) return res.status(400).json({ message: "Требуется имя пользователя." });

    try {
        // Mongoose позволяет обновлять вложенные объекты. Sequelize требует плоский объект.
        // Мы предполагаем, что обновления приходят в плоском формате (например: { diamonds: 100, currentSkin: 'new' })
        const [rowsAffected] = await User.update(updates, { 
            where: { username }
        });

        if (rowsAffected === 0) return res.status(404).json({ message: "Пользователь не найден." });

        // Получаем обновленный объект для отправки клиенту
        const updatedUser = await User.findOne({ where: { username } });
        
        res.json(formatUserData(updatedUser));

    } catch (err) {
        console.error("User update error:", err);
        res.status(500).json({ message: 'Ошибка обновления данных.' });
    }
});


// Автоматическое создание админ-аккаунта (БЕЗОПАСНОСТЬ)
async function createAdminUser() {
    const adminUsername = 'Today_Idk';
    // Пароль берется из .env, чтобы не хардкодить его в коде
    const adminPassword = process.env.ADMIN_PASSWORD; 
    
    if (!adminPassword) {
        console.warn("⚠️ ВНИМАНИЕ: Переменная ADMIN_PASSWORD не найдена в .env. Администратор не будет создан!");
        return;
    }

    let adminUser = await User.findOne({ where: { username: adminUsername } });

    if (!adminUser) {
        const hashedPassword = await bcrypt.hash(adminPassword, 10);
        await User.create({
            username: adminUsername,
            password: hashedPassword,
            isAdmin: true,
            diamonds: 999999,
            coins: 999999
        });
        console.log(`Администратор ${adminUsername} создан с паролем из .env.`);
    } else if (!adminUser.isAdmin) {
        // Обновляем статус, если пользователь существует, но не имеет админки
        await User.update({ isAdmin: true }, { where: { username: adminUsername } });
        console.log(`Администратору ${adminUsername} выдана админка.`);
    }
}

// Запуск сервера и синхронизация БД
sequelize.sync({ force: false })
    .then(async () => {
        console.log('SQLite: Соединение установлено. Модели синхронизированы.');
        await createAdminUser(); // Создаем админа после синхронизации
        app.listen(PORT, () => {
            console.log(`Сервер запущен на http://localhost:${PORT}`);
        });
    })
    .catch(err => console.error('Ошибка подключения SQLite:', err));