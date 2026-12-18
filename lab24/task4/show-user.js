'use strict';

// Демонстрация того, что пароль в БД хранится в виде bcrypt-хэша.

const db = require('./db');
const User = require('./models/user');

async function main() {
  await db.init();
  const email = process.argv[2] || 'ivan@example.com';
  const user = await User.findByEmail(email);
  if (!user) {
    console.log(`Пользователь ${email} не найден`);
  } else {
    console.log(JSON.stringify({
      email: user.email,
      role: user.role,
      password: '<не хранится в открытом виде>',
      passwordHash: user.passwordHash,
      bcryptPrefix: user.passwordHash.slice(0, 7),
      refreshTokens: user.refreshTokens?.length || 0,
    }, null, 2));
  }
  await db.shutdown();
}

main().catch((error) => {
  console.error(`✖ ${error.message}`);
  process.exitCode = 1;
});
