'use strict';

function toPublic(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    group_name: row.group_name,
    course: row.course,
    grade: row.grade === null ? null : Number(row.grade),
    created_at: row.created_at ? new Date(row.created_at).toISOString() : null
  };
}

module.exports = { toPublic };
