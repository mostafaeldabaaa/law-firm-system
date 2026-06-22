const Document = require('../models/Document');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');
const sendResponse = require('../utils/sendResponse');

/**
 * POST /api/v1/documents
 * Expects the file to have been processed by the `upload` (multer)
 * middleware first, making req.file available.
 */
const createDocument = catchAsync(async (req, res, next) => {
  if (!req.file) {
    return next(new AppError('A file is required to create a document.', 400));
  }

  const { title, case: caseId, category } = req.body;

  const document = await Document.create({
    title,
    case: caseId || null,
    category,
    uploadedBy: req.user._id,
    currentVersion: 1,
    versions: [
      {
        versionNumber: 1,
        filePath: req.file.path,
        fileSize: req.file.size,
        uploadedBy: req.user._id,
        note: 'Initial upload',
      },
    ],
  });

  sendResponse(res, 201, { message: 'Document uploaded successfully.', data: { document } });
});

/**
 * POST /api/v1/documents/:id/versions
 * Document Versioning: appends a new version rather than overwriting
 * the file, preserving full history for legal/audit purposes.
 */
const addDocumentVersion = catchAsync(async (req, res, next) => {
  if (!req.file) {
    return next(new AppError('A file is required to add a new version.', 400));
  }

  const document = await Document.findById(req.params.id);
  if (!document) return next(new AppError('No document found with that id.', 404));

  const nextVersion = document.currentVersion + 1;

  document.versions.push({
    versionNumber: nextVersion,
    filePath: req.file.path,
    fileSize: req.file.size,
    uploadedBy: req.user._id,
    note: req.body.note || '',
  });
  document.currentVersion = nextVersion;

  await document.save();

  sendResponse(res, 201, {
    message: `Version ${nextVersion} added successfully.`,
    data: { document },
  });
});

const getAllDocuments = catchAsync(async (req, res) => {
  const { case: caseId, category, page = 1, limit = 20 } = req.query;

  const filter = {};
  if (caseId) filter.case = caseId;
  if (category) filter.category = category;

  const skip = (Number(page) - 1) * Number(limit);

  const [documents, total] = await Promise.all([
    Document.find(filter)
      .select('-versions.filePath') // don't leak raw server paths in list view
      .populate('uploadedBy', 'firstName lastName')
      .skip(skip)
      .limit(Number(limit))
      .sort({ createdAt: -1 }),
    Document.countDocuments(filter),
  ]);

  sendResponse(res, 200, {
    data: { documents },
    meta: { total, page: Number(page), limit: Number(limit), totalPages: Math.ceil(total / limit) },
  });
});

const getDocument = catchAsync(async (req, res, next) => {
  const document = await Document.findById(req.params.id).populate('uploadedBy', 'firstName lastName');
  if (!document) return next(new AppError('No document found with that id.', 404));
  sendResponse(res, 200, { data: { document } });
});

const deleteDocument = catchAsync(async (req, res, next) => {
  const document = await Document.findByIdAndDelete(req.params.id);
  if (!document) return next(new AppError('No document found with that id.', 404));
  sendResponse(res, 204, { message: 'Document deleted successfully.' });
});

module.exports = {
  createDocument,
  addDocumentVersion,
  getAllDocuments,
  getDocument,
  deleteDocument,
};
