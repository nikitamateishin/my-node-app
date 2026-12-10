'use strict';

const student = {
  fullName: 'Матеишин Никита',
  group: '478',
  lab: '№17',
};

function formatDate(date = new Date()) {
  const pad = (value) => String(value).padStart(2, '0');
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`;
}

function getInfo() {
  return [
    `Группа: ${student.group}`,
    `Студент: ${student.fullName}`,
    `Лабораторная работа: ${student.lab}`,
    `Дата: ${formatDate()}`,
  ].join('\n');
}

module.exports = { student, formatDate, getInfo };
