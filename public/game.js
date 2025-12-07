// public/game.js (Полная и исправленная версия)

// --- Глобальные переменные ---
const API_URL = '/api';

let gameState = {
    // UI state
    currentScreen: 'login-screen',
    loggedInUser: null, 
    
    // Game state
    isRunning: false,
    isPaused: false,
    levelData: null,
    currentAttempt: 1,

    // Player settings 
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
if (canvas) {
    var ctx = canvas.getContext('2d');
    canvas.width = 1280;
    canvas.height = 720;
} else {
    console.error("Canvas element not found!");
}
const groundY = 680; 

// --- Объекты Уровней (СЛОЖНЫЕ УРОВНИ) ---
const LEVELS = [
    { id: 1, name: "Training Ground", difficulty: "Easy", length: 1500, objects: [
        { x: 500, y: groundY - 30, w: 30, h: 30, type: 'spike' }, 
        { x: 750, y: groundY - 60, w: 60, h: 60, type: 'block' },
        { x: 1000, y: groundY - 30, w: 30, h: 30, type: 'spike' }, 
    ] },
    { id: 2, name: "Rage Zone", difficulty: "Normal", length: 3000, objects: [
        { x: 500, y: groundY - 60, w: 100, h: 60, type: 'block' },
        { x: 650, y: groundY - 30, w: 30, h: 30, type: 'spike' },
        { x: 800, y: groundY - 30, w: 30, h: 30, type: 'spike' },
        { x: 1200, y: groundY - 120, w: 60, h: 120, type: 'block' },
        { x: 1260, y: groundY - 30, w: 30, h: 30, type: 'spike' }, 
        { x: 1500, y: groundY - 30, w: 90, h: 30, type: 'block' }, 
        { x: 1600, y: groundY - 30, w: 30, h: 30, type: 'spike' }, 
    ] },
    { id: 3, name: "Insanity", difficulty: "Hard", length: 5000, objects: [
        { x: 500, y: groundY - 30, w: 30, h: 30, type: 'spike' }, 
        { x: 550, y: groundY - 30, w: 30, h: 30, type: 'spike' }, 
        { x: 600, y: groundY - 30, w: 30, h: 30, type: 'spike' }, 
        { x: 900, y: groundY - 60, w: 30, h: 60, type: 'block' },
        { x: 1100, y: groundY - 90, w: 30, h: 90, type: 'block' },
        { x: 1300, y: groundY - 30, w: 10, h: 30, type: 'spike' }, 
        { x: 1320, y: groundY - 30, w: 10, h: 30, type: 'spike' }, 
        { x: 1340, y: groundY - 30, w: 10, h: 30, type: 'spike' }, 
    ] },
];

// --- Объекты Магазина (РАСШИРЕННЫЙ МАГАЗИН) ---
const SHOP_ITEMS = {
    skins: [
        { id: 'line', name: 'Line', cost: 0, type: 'skin' },
        { id: 'cube_1', name: 'Cube Alpha', cost: 50, type: 'skin' },
        { id: 'cube_2', name: 'Cube Beta', cost: 150, type: 'skin' },
        { id: 'cube_3', name: 'Cube Gamma', cost: 300, type: 'skin' },
    ],
    strokes: [ // Обводка
        { id: '#000000', name: 'Classic Black', cost: 0, type: 'stroke' },
        { id: '#ffffff', name: 'Bright White', cost: 50, type: 'stroke' },
        { id: '#ff0000', name: 'Lava Red', cost: 150, type: 'stroke' },
        { id: '#00ff00', name: 'Matrix Green', cost: 300, type: 'stroke' },
    ],
    ships: [ // Скины кораблей
        { id: 'ship_default', name: 'Basic Ship', cost: 0, type: 'ship' },
        { id: 'ship_1', name: 'Advanced Fighter', cost: 200, type: 'ship' },
        { id: 'ship_2', name: 'UFO Disk', cost: 500, type: 'ship' },
    ]
};


// --- UI Утилиты ---
function showScreen(screenId) {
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
    
    const gameCanvas = document.getElementById('gameCanvas');
    if (gameCanvas) gameCanvas.style.display = (screenId === 'game-ui') ? 'block' : 'none';
    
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
    
    // Преобразуем updates в плоский объект для Sequelize
    const flatUpdates = {};
    for (const key in updates) {
        if (typeof updates[key] === 'object' && updates[key] !== null && !Array.isArray(updates[key])) {
            Object.assign(flatUpdates, updates[key]);
        } else {
            flatUpdates[key] = updates[key];
        }
    }
    
    const data = await fetchAPI('/user/update', 'POST', { username, updates: flatUpdates }); 
    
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


// --- Логика Аутентификации и Меню ---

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
        
        // Инициализация player settings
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

    gameState.isRunning = true;
    gameState.isPaused = false;
    // Сброс позиции и состояния
    gameState.player.x = 50;
    gameState.player.y = groundY - gameState.player.size;
    gameState.player.velocityY = 0;
    gameState.player.isDead = false;
    gameState.currentAttempt = 1; 
    document.getElementById('attempt-count').textContent = gameState.currentAttempt;
    
    showScreen('game-ui');
    gameLoop();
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
    // Обновляем значение Color Picker на текущий цвет игрока
    document.getElementById('custom-color-picker').value = gameState.loggedInUser.currentColor;
    
    renderShop('skins'); 
    
    // Настройка обработчиков вкладок
    document.querySelectorAll('#shop-categories button').forEach(button => {
        button.onclick = () => {
            document.querySelectorAll('#shop-categories button').forEach(b => b.classList.remove('active'));
            button.classList.add('active');
            renderShop(button.getAttribute('data-category'));
        };
    });
};

// Функция: Установка пользовательского цвета
window.setCustomColor = async () => {
    const newColor = document.getElementById('custom-color-picker').value;
    
    const data = await updateUserOnServer({ currentColor: newColor });

    if (data) {
        alert(`Цвет обновлен на ${newColor}!`);
        gameState.player.color = newColor;
        // Перерисовывать магазин не обязательно, но если мы на экране магазина, это обновит предпросмотр обводки
        if (gameState.currentScreen === 'shop-screen') {
            const currentCategory = document.querySelector('#shop-categories button.active').getAttribute('data-category');
            renderShop(currentCategory);
        }
    }
};

function renderShop(category) {
    const container = document.getElementById('shop-container');
    container.innerHTML = '';
    const user = gameState.loggedInUser;
    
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
        if (category === 'strokes') {
            // Предпросмотр обводки использует текущий цвет игрока и обводку товара
            preview = `<div class="stroke-preview" style="background-color: ${user.currentColor}; border: 3px solid ${item.id};"></div>`;
        } else if (category === 'ships') {
            // Предпросмотр корабля
            preview = `<div class="ship-preview" style="background-color: ${user.currentColor};"></div>`;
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
        strokes: 'currentStroke', 
        ships: 'currentShipSkin' 
    };
    const fieldName = fieldMap[category];
    
    const updates = {};
    updates[fieldName] = itemId;

    const data = await updateUserOnServer(updates);

    if (data) {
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
    
    const currentList = user[unlockedKey] || [];
    if (currentList.includes(itemId)) {
        alert("Уже куплено!");
        return;
    }
    
    const newUnlockedList = [...currentList, itemId];
    
    const updates = {
        coins: user.stats.coins - cost, 
        [unlockedKey]: newUnlockedList
    };

    const data = await updateUserOnServer(updates);

    if (data) {
        renderShop(category);
    }
}


// --- Логика Лидерборда ---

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


// --- Основная Игровая Логика ---

function drawPlayer() {
    if (!ctx) return;
    
    ctx.fillStyle = gameState.player.color;
    ctx.strokeStyle = gameState.player.stroke;
    ctx.lineWidth = 2;
    
    // Режим корабля (в воздухе)
    if (gameState.player.y + gameState.player.size < groundY) {
        
        // Упрощенная отрисовка корабля
        ctx.beginPath();
        ctx.moveTo(gameState.player.x, gameState.player.y + gameState.player.size / 2);
        ctx.lineTo(gameState.player.x + gameState.player.size, gameState.player.y);
        ctx.lineTo(gameState.player.x + gameState.player.size, gameState.player.y + gameState.player.size);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        
    } else {
        // Режим квадрата (на земле)
        ctx.fillRect(gameState.player.x, gameState.player.y, gameState.player.size, gameState.player.size);
        ctx.strokeRect(gameState.player.x, gameState.player.y, gameState.player.size, gameState.player.size);
    }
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
                if (obj.type === 'spike' || obj.type === 'block') { 
                    player.isDead = true;
                    gameOver();
                    return;
                }
            }
        }
    }
    
    // 4. Движение уровня 
    if (gameState.levelData) {
        const levelSpeed = 5;
        gameState.levelData.objects.forEach(obj => {
            obj.x -= levelSpeed;
        });

        const totalLength = gameState.levelData.length;
        const lastObjectX = gameState.levelData.objects[gameState.levelData.objects.length - 1]?.x || 0;
        const currentProgress = Math.min(100, Math.max(0, 100 * (1 - lastObjectX / totalLength)));
        
        document.getElementById('progress-bar').style.width = `${currentProgress}%`;
        document.getElementById('progress-percent').textContent = `${Math.floor(currentProgress)}%`;

        if (currentProgress >= 99) {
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

    const deltaTime = timestamp - lastTime;
    if (deltaTime < 1000 / 60) {
        requestAnimationFrame(gameLoop);
        return;
    }
    lastTime = timestamp;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawLevel();
    drawPlayer();
    updateGame();

    requestAnimationFrame(gameLoop);
}

// --- Обработчики Ввода ---

function playerJump() {
    if (!gameState.isRunning || gameState.isPaused) return;
    
    if (gameState.player.y + gameState.player.size >= groundY) {
        // На земле (Cube Mode)
        gameState.player.velocityY = gameState.player.jumpPower;
        gameState.player.isJumping = true;
    } else {
        // В воздухе (Ship Mode)
        gameState.player.velocityY = gameState.player.jumpPower * 0.7;
    }
}

document.addEventListener('keydown', (e) => {
    if (gameState.currentScreen === 'game-ui' && gameState.isRunning) {
        if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
            e.preventDefault(); 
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
    if (canvas && !ctx) {
        ctx = canvas.getContext('2d');
    }
});