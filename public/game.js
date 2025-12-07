// public/game.js (Полная и исправленная версия)

// --- Глобальные переменные ---
const API_URL = '/api';

let gameState = {
    // UI state
    currentScreen: 'login-screen',
    loggedInUser: null, // Здесь хранятся данные пользователя
    
    // Game state
    isRunning: false,
    isPaused: false,
    levelData: null,
    currentAttempt: 1,

    // Player settings (извлекаются из loggedInUser.skins)
    player: {
        x: 50,
        y: 650,
        size: 30,
        color: '#00d2ff',
        stroke: '#000000',
        skin: 'line',
        shipSkin: 'ship_default',
        gravity: 0.8,
        jumpPower: -18,
        velocityY: 0,
        isJumping: false,
        isDead: false
    }
};

// --- Игровой Canvas и Контекст ---
const canvas = document.getElementById('gameCanvas');
// Проверка на существование canvas, так как он находится внутри #game-ui
if (canvas) {
    var ctx = canvas.getContext('2d');
    canvas.width = 1280;
    canvas.height = 720;
} else {
    // В случае, если game.js загружается до DOM, или canvas не найден
    console.error("Canvas element not found!");
}

const groundY = 680; // Положение земли

// --- Объекты Уровней (Пример) ---
const LEVELS = [
    { id: 1, name: "Stereo Madness", difficulty: "Easy", length: 2000, objects: [{ x: 500, y: groundY - 30, w: 30, h: 30, type: 'spike' }, { x: 700, y: groundY - 60, w: 30, h: 60, type: 'block' },] },
    { id: 2, name: "Back on Track", difficulty: "Normal", length: 3000, objects: [{ x: 600, y: groundY - 30, w: 30, h: 30, type: 'spike' }, { x: 900, y: groundY - 60, w: 60, h: 60, type: 'block' },] }
];

// --- Объекты Магазина (Пример) ---
const SHOP_ITEMS = {
    skins: [
        { id: 'line', name: 'Line', cost: 0, type: 'skin' },
        { id: 'cube_1', name: 'Cube 1', cost: 50, type: 'skin' },
        { id: 'cube_2', name: 'Cube 2', cost: 150, type: 'skin' },
    ],
    colors: [
        { id: '#00d2ff', name: 'Neon Blue', cost: 0, type: 'color' },
        { id: '#ff0055', name: 'Neon Red', cost: 100, type: 'color' },
        { id: '#39ff14', name: 'Neon Green', cost: 100, type: 'color' },
    ],
    ships: [
        { id: 'ship_default', name: 'Basic Ship', cost: 0, type: 'ship' },
        { id: 'ship_1', name: 'Advanced', cost: 200, type: 'ship' },
    ]
};


// --- UI Утилиты (ИСПРАВЛЕНО: добавлена функция showScreen) ---
function showScreen(screenId) {
    // Массив всех экранов
    const screens = [
        'login-screen', 'menu-screen', 'levels-screen', 
        'shop-screen', 'leaderboard-screen', 'pause-menu', 
        'game-ui' 
    ];

    screens.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.classList.add('hidden');
        }
    });

    const targetEl = document.getElementById(screenId);
    if (targetEl) {
        targetEl.classList.remove('hidden');
    }
    
    // Специальный случай: game-ui содержит canvas
    if (screenId === 'game-ui') {
        const gameCanvas = document.getElementById('gameCanvas');
        if (gameCanvas) gameCanvas.style.display = 'block';
    } else {
        const gameCanvas = document.getElementById('gameCanvas');
        if (gameCanvas) gameCanvas.style.display = 'none';
    }
    
    gameState.currentScreen = screenId;
}

function updateStatsUI() {
    const user = gameState.loggedInUser;
    if (user) {
        document.getElementById('player-name').textContent = user.username;
        document.getElementById('diamonds').textContent = user.stats.diamonds;
        document.getElementById('coins').textContent = user.stats.coins;
    }
}

// --- API Функции ---

async function fetchAPI(endpoint, method = 'GET', body = null) {
    const options = {
        method,
        headers: { 'Content-Type': 'application/json' },
    };
    if (body) {
        options.body = JSON.stringify(body);
    }
    try {
        const response = await fetch(`${API_URL}${endpoint}`, options);
        
        // Ответ 404/500 обрабатываем как ошибку
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || `HTTP Error ${response.status}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('API Error:', error.message);
        return { error: error.message };
    }
}


async function updateUserOnServer(updates) {
    const username = gameState.loggedInUser.username;
    
    const data = await fetchAPI('/user/update', 'POST', { username, updates });
    
    if (data.error) {
        console.error("Ошибка обновления:", data.error);
        alert(`Ошибка обновления: ${data.error}`);
        return null;
    }
    
    // Успех: обновляем локальное состояние
    gameState.loggedInUser = data;
    updateStatsUI();
    
    // Обновляем настройки игрока для Canvas
    if (data.currentSkin) gameState.player.skin = data.currentSkin;
    if (data.currentColor) gameState.player.color = data.currentColor;
    if (data.currentStroke) gameState.player.stroke = data.currentStroke;
    if (data.currentShipSkin) gameState.player.shipSkin = data.currentShipSkin;

    return data;
}


// --- Логика Аутентификации ---

window.login = async () => {
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    const errorEl = document.getElementById('error-message');
    errorEl.textContent = '';

    const data = await fetchAPI('/auth/login', 'POST', { username, password });

    if (data.error) {
        errorEl.textContent = data.error;
    } else {
        gameState.loggedInUser = data;
        
        // Инициализация player settings из данных сервера
        gameState.player.color = data.currentColor;
        gameState.player.stroke = data.currentStroke;
        gameState.player.skin = data.currentSkin;
        gameState.player.shipSkin = data.currentShipSkin;

        openMenu();
    }
};

window.logout = () => {
    gameState.loggedInUser = null;
    showScreen('login-screen');
};

// --- Логика Меню ---

window.openMenu = () => {
    if (gameState.loggedInUser) {
        updateStatsUI();
        showScreen('menu-screen');
    } else {
        showScreen('login-screen');
    }
};

window.backToMenu = () => {
    showScreen('menu-screen');
};

// --- Логика Уровней ---

window.openLevels = () => {
    const container = document.getElementById('levels-container');
    container.innerHTML = '';
    
    LEVELS.forEach(level => {
        const div = document.createElement('div');
        div.className = 'level-card';
        div.innerHTML = `
            <h3>${level.name}</h3>
            <p>${level.difficulty}</p>
            <button class="btn-primary" onclick="startGame(${level.id})">SELECT</button>
        `;
        container.appendChild(div);
    });
    showScreen('levels-screen');
};

window.startGame = (levelId) => {
    gameState.levelData = LEVELS.find(l => l.id === levelId);
    if (!gameState.levelData) return;

    // Сброс состояния игры
    gameState.isRunning = true;
    gameState.isPaused = false;
    gameState.player.x = 50;
    gameState.player.y = groundY - gameState.player.size;
    gameState.player.velocityY = 0;
    gameState.player.isDead = false;
    // Сброс счетчика, если уровень начинается сначала
    gameState.currentAttempt = 1; 
    document.getElementById('attempt-count').textContent = gameState.currentAttempt;
    
    showScreen('game-ui');
    gameLoop(); // Запуск игрового цикла
};

window.exitGame = () => {
    gameState.isRunning = false;
    gameState.isPaused = false;
    window.openMenu();
};

window.resumeGame = () => {
    if (gameState.isRunning) {
        gameState.isPaused = false;
        showScreen('game-ui');
        gameLoop();
    }
};

window.pauseGame = () => {
    gameState.isPaused = true;
    document.getElementById('pause-attempt').textContent = gameState.currentAttempt;
    showScreen('pause-menu');
};


// --- Логика Магазина ---

window.openShop = () => {
    showScreen('shop-screen');
    renderShop('skins'); // По умолчанию показываем скины
    // Настройка обработчиков вкладок
    document.querySelectorAll('#shop-categories button').forEach(button => {
        button.onclick = () => {
            document.querySelectorAll('#shop-categories button').forEach(b => b.classList.remove('active'));
            button.classList.add('active');
            renderShop(button.getAttribute('data-category'));
        };
    });
};

function renderShop(category) {
    const container = document.getElementById('shop-container');
    container.innerHTML = '';
    const user = gameState.loggedInUser;
    
    // Ключи для данных в объекте пользователя
    const unlockedKey = `unlocked${category.charAt(0).toUpperCase() + category.slice(1)}`;
    const currentKey = `current${category.charAt(0).toUpperCase() + category.slice(1)}`;

    const unlockedList = user[unlockedKey] || [];
    const currentItem = user[currentKey];
    
    SHOP_ITEMS[category].forEach(item => {
        const isOwned = unlockedList.includes(item.id);
        const isCurrent = currentItem === item.id;
        
        const div = document.createElement('div');
        div.className = `shop-item ${isOwned ? 'owned' : ''} ${isCurrent ? 'selected' : ''}`;
        
        let actionText = '';
        if (isCurrent) {
            actionText = 'ВЫБРАНО';
        } else if (isOwned) {
            actionText = 'ВЫБРАТЬ';
            div.onclick = () => selectItem(category, item.id);
        } else {
            actionText = `КУПИТЬ (${item.cost} 🟡)`;
            div.onclick = () => buyItem(category, item.id, item.cost);
        }

        let preview = '';
        if (category === 'colors') {
            preview = `<div class="color-preview" style="background-color: ${item.id};"></div>`;
        }

        div.innerHTML = `
            ${preview}
            <strong>${item.name}</strong>
            <p>${actionText}</p>
        `;
        container.appendChild(div);
    });
}

async function selectItem(category, itemId) {
    const fieldMap = {
        skins: 'currentSkin',
        colors: 'currentColor',
        strokes: 'currentStroke',
        ships: 'currentShipSkin'
    };
    const fieldName = fieldMap[category];
    
    const updates = {};
    updates[fieldName] = itemId;

    const data = await updateUserOnServer(updates);

    if (data) {
        // Обновление настроек игрока уже происходит внутри updateUserOnServer
        renderShop(category);
    }
}

async function buyItem(category, itemId, cost) {
    const user = gameState.loggedInUser;
    if (user.stats.coins < cost) {
        alert("Недостаточно монет!");
        return;
    }

    const unlockedKey = `unlocked${category.charAt(0).toUpperCase() + category.slice(1)}`;
    const newUnlockedList = [...user[unlockedKey], itemId];
    
    // В Sequelize статистика - это плоские поля: diamonds, coins
    const updates = {
        coins: user.stats.coins - cost, // Обновляем плоское поле 'coins'
        [unlockedKey]: newUnlockedList
    };

    const data = await updateUserOnServer(updates);

    if (data) {
        // Обновление UI и магазина
        renderShop(category);
    }
}


// --- Логика Лидерборда (ИСПРАВЛЕНО) ---

window.openLeaderboard = async () => {
    showScreen('leaderboard-screen');
    const tbody = document.querySelector('#leaderboard-table tbody');
    tbody.innerHTML = '<tr><td colspan="4">Загрузка...</td></tr>'; 
    
    const data = await fetchAPI('/leaderboard');

    if (data.error) {
        tbody.innerHTML = `<tr><td colspan="4" class="error-text">Ошибка загрузки: ${data.error}</td></tr>`;
        return;
    }

    tbody.innerHTML = '';
    
    if (data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4">Нет данных для отображения.</td></tr>';
        return;
    }

    // data - это массив объектов с полями: username, diamonds, coins (возвращается сервером)
    data.forEach((entry, index) => {
        const row = tbody.insertRow();
        row.innerHTML = `
            <td>${index + 1}</td>
            <td>${entry.username}</td>
            <td>${entry.diamonds} 💎</td>
            <td>${entry.coins} 🟡</td>
        `;
    });
};


// --- Основная Игровая Логика (Отрисовка и Обновление) ---

function drawPlayer() {
    if (!ctx) return;
    ctx.fillStyle = gameState.player.color;
    ctx.strokeStyle = gameState.player.stroke;
    ctx.lineWidth = 2;
    ctx.fillRect(gameState.player.x, gameState.player.y, gameState.player.size, gameState.player.size);
    ctx.strokeRect(gameState.player.x, gameState.player.y, gameState.player.size, gameState.player.size);
}

function drawLevel() {
    if (!ctx) return;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)'; 
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#111111'; 
    ctx.fillRect(0, groundY, canvas.width, canvas.height - groundY);

    if (gameState.levelData) {
        gameState.levelData.objects.forEach(obj => {
            if (obj.type === 'block') {
                ctx.fillStyle = '#555555';
                ctx.fillRect(obj.x, obj.y, obj.w, obj.h);
            } else if (obj.type === 'spike') {
                ctx.fillStyle = '#ff0055';
                ctx.beginPath();
                ctx.moveTo(obj.x, obj.y + obj.h); 
                ctx.lineTo(obj.x + obj.w / 2, obj.y); 
                ctx.lineTo(obj.x + obj.w, obj.y + obj.h); 
                ctx.closePath();
                ctx.fill();
            }
        });
    }
}

function updateGame() {
    const player = gameState.player;
    
    // 1. Физика
    player.velocityY += player.gravity;
    player.y += player.velocityY;

    // 2. Коллизии с землей
    if (player.y + player.size > groundY) {
        player.y = groundY - player.size;
        player.velocityY = 0;
        player.isJumping = false;
    }

    // 3. Коллизии с объектами
    if (gameState.levelData) {
        for (const obj of gameState.levelData.objects) {
            if (
                player.x < obj.x + obj.w &&
                player.x + player.size > obj.x &&
                player.y < obj.y + obj.h &&
                player.y + player.size > obj.y
            ) {
                if (obj.type === 'spike') {
                    player.isDead = true;
                    gameOver();
                    return;
                }
            }
        }
    }
    
    // 4. Движение уровня (горизонтальное)
    if (gameState.levelData) {
        const levelSpeed = 5;
        gameState.levelData.objects.forEach(obj => {
            obj.x -= levelSpeed;
        });

        // Обновление прогресса
        // (Сложная логика прогресса для примера опущена, делаем простое приближение)
        const progress = Math.min(100, (5000 - gameState.levelData.objects.reduce((max, obj) => Math.max(max, obj.x), 0)) / 50);
        document.getElementById('progress-bar').style.width = `${progress}%`;
        document.getElementById('progress-percent').textContent = `${Math.floor(progress)}%`;

        if (progress >= 100) {
            levelComplete();
        }
    }
}

function gameOver() {
    gameState.isRunning = false;
    gameState.currentAttempt++;
    
    setTimeout(() => {
        // Рестарт уровня
        startGame(gameState.levelData.id);
    }, 500);
}

function levelComplete() {
    gameState.isRunning = false;
    
    // Награды (Пример: +1 алмаз, +10 монет)
    const newDiamonds = gameState.loggedInUser.stats.diamonds + 1;
    const newCoins = gameState.loggedInUser.stats.coins + 10;

    // Обновление на сервере: передаем плоские поля
    updateUserOnServer({
        diamonds: newDiamonds,
        coins: newCoins
    }).then(data => {
        if (data) {
            alert("Уровень пройден! +1 💎, +10 🟡");
            openMenu();
        } else {
            alert("Уровень пройден, но ошибка сохранения прогресса!");
            openMenu();
        }
    });
}

let lastTime = 0;
function gameLoop(timestamp) {
    if (!gameState.isRunning || gameState.isPaused) return;

    // Ограничиваем частоту кадров (60 FPS)
    const deltaTime = timestamp - lastTime;
    if (deltaTime < 1000 / 60) {
        requestAnimationFrame(gameLoop);
        return;
    }
    lastTime = timestamp;

    // Очистка
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Отрисовка
    drawLevel();
    drawPlayer();

    // Обновление
    updateGame();

    // Следующий кадр
    requestAnimationFrame(gameLoop);
}

// --- Обработчики Ввода ---

function playerJump() {
    if (!gameState.isRunning || gameState.isPaused || gameState.player.isJumping) return;
    if (gameState.player.y + gameState.player.size >= groundY) { // Проверка, что стоит на земле
        gameState.player.velocityY = gameState.player.jumpPower;
        gameState.player.isJumping = true;
    }
}

document.addEventListener('keydown', (e) => {
    if (gameState.currentScreen === 'game-ui' && gameState.isRunning) {
        if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
            playerJump();
        } else if (e.code === 'Escape') {
            pauseGame();
        }
    }
});

document.addEventListener('click', (e) => {
    if (e.target === canvas && gameState.currentScreen === 'game-ui' && gameState.isRunning && !gameState.isPaused) {
        playerJump();
    }
});

// --- Инициализация ---
document.addEventListener('DOMContentLoaded', () => {
    showScreen('login-screen');
    // Убедитесь, что контекст инициализирован, если Canvas найден
    if (canvas && !ctx) {
        ctx = canvas.getContext('2d');
    }
});