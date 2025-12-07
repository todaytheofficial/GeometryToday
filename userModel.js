// userModel.js 

const { DataTypes } = require('sequelize');
const sequelize = require('./db');

// --- Хелперы для преобразования массивов в JSON-строку и обратно ---
function arrayToString(value) {
    if (Array.isArray(value)) {
        return JSON.stringify(value);
    }
    return value;
}

function stringToArray(value) {
    if (typeof value === 'string' && value.startsWith('[')) {
        try {
            return JSON.parse(value);
        } catch (e) {
            return [];
        }
    }
    return value;
}

// -------------------------------------------------------------------

const User = sequelize.define('User', {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true
    },
    username: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true
    },
    password: {
        type: DataTypes.STRING,
        allowNull: false
    },
    isAdmin: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    // Stats
    diamonds: { type: DataTypes.INTEGER, defaultValue: 0 },
    coins: { type: DataTypes.INTEGER, defaultValue: 0 },
    
    // Current Skins
    currentSkin: { type: DataTypes.STRING, defaultValue: 'line' },
    currentColor: { type: DataTypes.STRING, defaultValue: '#00d2ff' }, 
    currentStroke: { type: DataTypes.STRING, defaultValue: '#000000' },
    currentShipSkin: { type: DataTypes.STRING, defaultValue: 'ship_default' },
    
    // Unlocked Skins: Используем TEXT с геттерами/сеттерами для хранения JSON-массива
    unlockedSkins: { 
        type: DataTypes.TEXT, 
        defaultValue: JSON.stringify(['default']),
        get() { return stringToArray(this.getDataValue('unlockedSkins')); },
        set(value) { this.setDataValue('unlockedSkins', arrayToString(value)); }
    },
    unlockedColors: { 
        type: DataTypes.TEXT, 
        defaultValue: JSON.stringify(['#00d2ff']),
        get() { return stringToArray(this.getDataValue('unlockedColors')); },
        set(value) { this.setDataValue('unlockedColors', arrayToString(value)); }
    },
    unlockedStrokes: { 
        type: DataTypes.TEXT, 
        defaultValue: JSON.stringify(['#000000']),
        get() { return stringToArray(this.getDataValue('unlockedStrokes')); },
        set(value) { this.setDataValue('unlockedStrokes', arrayToString(value)); }
    },
    unlockedShipSkins: { 
        type: DataTypes.TEXT, 
        defaultValue: JSON.stringify(['basic_ship']),
        get() { return stringToArray(this.getDataValue('unlockedShipSkins')); },
        set(value) { this.setDataValue('unlockedShipSkins', arrayToString(value)); }
    }
}, {
    tableName: 'users',
    timestamps: true
});

module.exports = User;