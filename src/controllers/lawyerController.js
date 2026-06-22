const Lawyer = require('../models/Lawyer');
const { User } = require('../models/User');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');
const sendResponse = require('../utils/sendResponse');

/**
 * POST /api/v1/lawyers
 */
const createLawyer = catchAsync(async (req, res, next) => {
  const { user: userId, barNumber, specialties, yearsOfExperience, hourlyRate, bio } = req.body;

  const userDoc = await User.findById(userId);
  if (!userDoc) return next(new AppError('No user found with that id.', 404));
  if (!['lawyer', 'senior_lawyer', 'branch_manager'].includes(userDoc.role)) {
    return next(new AppError('Only users with a lawyer-tier role can be made into a lawyer profile.', 400));
  }

  const existingProfile = await Lawyer.findOne({ user: userId });
  if (existingProfile) return next(new AppError('This user already has a lawyer profile.', 409));

  const lawyer = await Lawyer.create({ user: userId, barNumber, specialties, yearsOfExperience, hourlyRate, bio });

  sendResponse(res, 201, { message: 'Lawyer profile created successfully.', data: { lawyer } });
});

/**
 * GET /api/v1/lawyers
 * Supports filtering by specialty and availability, and pagination.
 */
const getAllLawyers = catchAsync(async (req, res) => {
  const { specialty, isAvailable, page = 1, limit = 20 } = req.query;

  const filter = {};
  if (specialty) filter.specialties = specialty;
  if (isAvailable !== undefined) filter.isAvailable = isAvailable === 'true';

  const skip = (Number(page) - 1) * Number(limit);

  const [lawyers, total] = await Promise.all([
    Lawyer.find(filter)
      .populate('user', 'firstName lastName email phone role')
      .sort({ 'performance.casesClosed': -1 })
      .skip(skip)
      .limit(Number(limit)),
    Lawyer.countDocuments(filter),
  ]);

  sendResponse(res, 200, {
    data: { lawyers },
    meta: { total, page: Number(page), limit: Number(limit), totalPages: Math.ceil(total / limit) },
  });
});

/**
 * GET /api/v1/lawyers/:id
 */
const getLawyer = catchAsync(async (req, res, next) => {
  const lawyer = await Lawyer.findById(req.params.id).populate('user', 'firstName lastName email phone role');
  if (!lawyer) return next(new AppError('No lawyer found with that id.', 404));
  sendResponse(res, 200, { data: { lawyer } });
});

/**
 * PATCH /api/v1/lawyers/:id
 */
const updateLawyer = catchAsync(async (req, res, next) => {
  const allowedFields = ['specialties', 'yearsOfExperience', 'hourlyRate', 'bio', 'isAvailable'];
  const updates = {};
  allowedFields.forEach((field) => {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  });

  const lawyer = await Lawyer.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true,
  });

  if (!lawyer) return next(new AppError('No lawyer found with that id.', 404));
  sendResponse(res, 200, { message: 'Lawyer profile updated successfully.', data: { lawyer } });
});

/**
 * DELETE /api/v1/lawyers/:id
 */
const deleteLawyer = catchAsync(async (req, res, next) => {
  const lawyer = await Lawyer.findByIdAndDelete(req.params.id);
  if (!lawyer) return next(new AppError('No lawyer found with that id.', 404));
  sendResponse(res, 204, { message: 'Lawyer profile deleted successfully.' });
});

/**
 * GET /api/v1/lawyers/:id/performance
 * Performance Analytics dashboard data (KPIs from the spec):
 * Win Rate, Closed Cases, Avg Resolution Time, Attendance Rate, Revenue.
 */
const getLawyerPerformance = catchAsync(async (req, res, next) => {
  const lawyer = await Lawyer.findById(req.params.id).populate('user', 'firstName lastName');
  if (!lawyer) return next(new AppError('No lawyer found with that id.', 404));

  sendResponse(res, 200, {
    data: {
      lawyer: { id: lawyer._id, name: `${lawyer.user.firstName} ${lawyer.user.lastName}` },
      kpis: {
        winRate: lawyer.winRate,
        casesClosed: lawyer.performance.casesClosed,
        activeCases: lawyer.performance.activeCases,
        averageResolutionDays: lawyer.performance.averageResolutionDays,
        attendanceRate: lawyer.performance.attendanceRate,
        revenueGenerated: lawyer.performance.revenueGenerated,
      },
      lastCalculatedAt: lawyer.performance.lastCalculatedAt,
    },
  });
});

module.exports = {
  createLawyer,
  getAllLawyers,
  getLawyer,
  updateLawyer,
  deleteLawyer,
  getLawyerPerformance,
};
