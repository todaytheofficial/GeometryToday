const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  stats: {
    diamonds: { type: Number, default: 0 },
    coins: { type: Number, default: 0 },
  },
  currentSkin: { type: String, default: '#00d2ff' },
  unlockedSkins: { type: [String], default: ['#00d2ff'] },
  completedLevels: { type: [String], default: [] } 
});

module.exports = mongoose.model('User', UserSchema);