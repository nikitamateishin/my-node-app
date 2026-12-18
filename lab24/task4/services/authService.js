'use strict';

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/user');
const { config } = require('../../config');
const { line } = require('../../lib/log');

class AuthError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function tokens(user) {
  const payload = { userId: String(user._id), email: user.email, role: user.role || 'user' };
  const accessToken = jwt.sign(payload, config.JWT_SECRET, { algorithm: 'HS256', expiresIn: '15m' });
  const refreshToken = jwt.sign(payload, config.JWT_REFRESH_SECRET, { algorithm: 'HS256', expiresIn: '7d' });
  return { accessToken, refreshToken, expiresIn: 900 };
}

class AuthService {
  async register(data) {
    line('AUTH', `Регистрация: ${data.email}`);
    if (await User.findByEmail(data.email)) throw new AuthError(409, 'Email already exists');
    const passwordHash = await bcrypt.hash(data.password, 10);
    line('AUTH', `Пароль захэширован bcrypt: ${passwordHash.slice(0, 24)}...`);
    const user = await User.create({
      name: data.name,
      email: data.email,
      passwordHash,
      group_name: data.group_name || 'ББМО-01-23',
      role: data.role || 'user',
    });
    return { userId: String(user._id), email: user.email, ...tokens(user) };
  }

  async login(email, password) {
    line('AUTH', `Попытка входа: ${email}`);
    const user = await User.findByEmail(email);
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      line('AUTH', `Неудачный вход: ${email}`);
      throw new AuthError(401, 'Invalid credentials');
    }
    line('AUTH', `Успешный вход: ${email}`);
    const pair = tokens(user);
    await User.setRefreshToken(String(user._id), pair.refreshToken);
    return { ...pair, role: user.role || 'user' };
  }

  async refresh(token) {
    try {
      const payload = jwt.verify(token, config.JWT_REFRESH_SECRET, { algorithms: ['HS256'] });
      const user = await User.findById(payload.userId);
      if (!user || !user.refreshTokens?.includes(token)) throw new Error('revoked');
      line('AUTH', `Токен обновлён: ${payload.email}`);
      return tokens(user);
    } catch {
      throw new AuthError(401, 'Invalid or expired refresh token');
    }
  }

  async logout(token) {
    try {
      const payload = jwt.verify(token, config.JWT_REFRESH_SECRET, { algorithms: ['HS256'] });
      await User.clearRefreshToken(payload.userId, token);
    } catch { /* уже недействителен */ }
    line('AUTH', 'Выполнен logout');
    return { loggedOut: true };
  }
}

module.exports = AuthService;
module.exports.AuthError = AuthError;
