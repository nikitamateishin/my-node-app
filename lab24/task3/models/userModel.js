'use strict';

const { getDb } = require('../db');
const { line } = require('../../lib/log');

function collection() {
  return getDb().collection('users');
}

function buildFilter(query) {
  const filter = {};
  if (query.group_name) filter.group_name = query.group_name;
  if (query.course) filter.course = query.course;
  if (query.age_min || query.age_max) {
    filter.age = {};
    if (query.age_min) filter.age.$gte = query.age_min;
    if (query.age_max) filter.age.$lte = query.age_max;
  }
  return filter;
}

function buildSort(sort) {
  if (!sort) return { created_at: -1 };
  const field = sort.startsWith('-') ? sort.slice(1) : sort;
  const direction = sort.startsWith('-') ? -1 : 1;
  return { [field]: direction };
}

class UserModel {
  static async ensureIndexes() {
    await collection().createIndex({ name: 'text', email: 'text' }, { name: 'text_search' });
    line('MODEL', 'Текстовый индекс создан: name + email');
  }

  static async findWithQuery(query) {
    const filter = buildFilter(query);
    const total = await collection().countDocuments(filter);
    const pages = Math.ceil(total / query.limit) || 1;
    const data = await collection()
      .find(filter)
      .sort(buildSort(query.sort))
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .toArray();
    return { data, pagination: { total, page: query.page, limit: query.limit, pages } };
  }

  static async search(q, limit) {
    const docs = await collection()
      .find({ $text: { $search: q } }, { score: { $meta: 'textScore' } })
      .sort({ score: { $meta: 'textScore' } })
      .limit(limit)
      .toArray();
    return { found: docs.length, data: docs };
  }

  static async stats() {
    const result = await collection().aggregate([
      {
        $facet: {
          total: [{ $count: 'count' }],
          averageAge: [{ $group: { _id: null, value: { $avg: '$age' } } }],
          byGroup: [{ $group: { _id: '$group_name', count: { $sum: 1 } } }],
          byCourse: [{ $group: { _id: '$course', count: { $sum: 1 } } }],
        },
      },
    ]).toArray();
    const facet = result[0] || {};
    return {
      total: facet.total?.[0]?.count || 0,
      averageAge: Number((facet.averageAge?.[0]?.value || 0).toFixed(1)),
      byGroup: Object.fromEntries((facet.byGroup || []).map((x) => [x._id, x.count])),
      byCourse: Object.fromEntries((facet.byCourse || []).map((x) => [x._id, x.count])),
    };
  }

  static async allForExport() {
    return collection().find({}).sort({ name: 1 }).toArray();
  }
}

module.exports = UserModel;
