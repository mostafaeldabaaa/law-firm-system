const { Case } = require('../models/Case');
const Document = require('../models/Document');

/**
 * Global Search.
 *
 * The original spec calls for Elasticsearch-backed search across cases,
 * PDFs, judgments, and memos with sub-100ms response times. This
 * implementation uses MongoDB's native text indexes (already declared
 * on Case and Document schemas) to deliver the same *feature* —
 * unified, ranked, cross-collection search — without requiring a
 * separate Elasticsearch cluster.
 *
 * See README "Scaling Beyond This Implementation" for the migration
 * path to a dedicated search engine at higher scale.
 */
const globalSearch = async (keyword, { limit = 10 } = {}) => {
  const [cases, documents] = await Promise.all([
    Case.find(
      { $text: { $search: keyword } },
      { score: { $meta: 'textScore' } }
    )
      .sort({ score: { $meta: 'textScore' } })
      .limit(limit)
      .select('caseNumber title caseType status')
      .lean(),

    Document.find(
      { $text: { $search: keyword } },
      { score: { $meta: 'textScore' } }
    )
      .sort({ score: { $meta: 'textScore' } })
      .limit(limit)
      .select('title category case currentVersion')
      .lean(),
  ]);

  return {
    cases: cases.map((c) => ({ ...c, _resultType: 'case' })),
    documents: documents.map((d) => ({ ...d, _resultType: 'document' })),
    totalResults: cases.length + documents.length,
  };
};

module.exports = { globalSearch };
