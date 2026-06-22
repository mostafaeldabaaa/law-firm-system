const mongoose = require('mongoose');

const documentVersionSchema = new mongoose.Schema(
  {
    versionNumber: { type: Number, required: true },
    filePath: { type: String, required: true },
    fileSize: Number,
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    note: String,
  },
  { timestamps: true }
);

/**
 * Document Management. Files are stored on disk (local /uploads in this
 * implementation) with the path persisted here; in production this
 * `filePath` would point to an S3 / Cloudflare R2 object key instead —
 * the schema doesn't need to change, only the storage adapter in
 * services/storageService.js.
 */
const documentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    case: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Case',
      default: null,
    },
    category: {
      type: String,
      enum: ['contract', 'judgment', 'memo', 'evidence', 'correspondence', 'other'],
      default: 'other',
    },
    currentVersion: {
      type: Number,
      default: 1,
    },
    versions: [documentVersionSchema],
    // Plain-text extraction used for full-text search (see searchService.js).
    // In a production system this would be populated by an OCR/parsing
    // pipeline; kept as a simple field here to demonstrate the search flow.
    extractedText: {
      type: String,
      default: '',
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    isSigned: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

documentSchema.index({ case: 1 });
documentSchema.index({ title: 'text', extractedText: 'text' });

const Document = mongoose.model('Document', documentSchema);

module.exports = Document;
