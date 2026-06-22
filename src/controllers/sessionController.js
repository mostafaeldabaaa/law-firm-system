const Session = require('../models/Session');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');
const sendResponse = require('../utils/sendResponse');
const { assertNoConflict, rescheduleSession } = require('../services/sessionService');
const { createNotification } = require('../services/notificationService');

/**
 * POST /api/v1/sessions
 * Runs Conflict Detection before creating the session, exactly as
 * described in the spec's business logic.
 */
const createSession = catchAsync(async (req, res) => {
  const { case: caseId, lawyer, startTime, endTime, type, title, location, attendees, notes } = req.body;

  await assertNoConflict({ lawyerId: lawyer, startTime, endTime });

  const session = await Session.create({
    case: caseId,
    lawyer,
    startTime,
    endTime,
    type,
    title,
    location,
    attendees,
    notes,
  });

  await createNotification({
    recipientId: lawyer,
    title: 'New session scheduled',
    message: `A new session "${title}" was scheduled for you on ${new Date(startTime).toLocaleString()}.`,
    relatedResource: { resourceType: 'Session', resourceId: session._id },
  });

  sendResponse(res, 201, { message: 'Session scheduled successfully.', data: { session } });
});

/**
 * GET /api/v1/sessions
 */
const getAllSessions = catchAsync(async (req, res) => {
  const { lawyer, case: caseId, status, from, to, page = 1, limit = 20 } = req.query;

  const filter = {};
  if (lawyer) filter.lawyer = lawyer;
  if (caseId) filter.case = caseId;
  if (status) filter.status = status;
  if (from || to) {
    filter.startTime = {};
    if (from) filter.startTime.$gte = new Date(from);
    if (to) filter.startTime.$lte = new Date(to);
  }

  const skip = (Number(page) - 1) * Number(limit);

  const [sessions, total] = await Promise.all([
    Session.find(filter)
      .populate('case', 'caseNumber title')
      .populate('lawyer')
      .skip(skip)
      .limit(Number(limit))
      .sort({ startTime: 1 }),
    Session.countDocuments(filter),
  ]);

  sendResponse(res, 200, {
    data: { sessions },
    meta: { total, page: Number(page), limit: Number(limit), totalPages: Math.ceil(total / limit) },
  });
});

/**
 * GET /api/v1/sessions/:id
 */
const getSession = catchAsync(async (req, res, next) => {
  const session = await Session.findById(req.params.id).populate('case').populate('lawyer');
  if (!session) return next(new AppError('No session found with that id.', 404));
  sendResponse(res, 200, { data: { session } });
});

/**
 * POST /api/v1/sessions/:id/reschedule
 * Auto Rescheduling feature: creates a linked replacement session
 * after re-running conflict detection on the new time slot.
 */
const reschedule = catchAsync(async (req, res, next) => {
  const session = await Session.findById(req.params.id);
  if (!session) return next(new AppError('No session found with that id.', 404));
  if (session.status !== 'scheduled') {
    return next(new AppError(`Cannot reschedule a session with status '${session.status}'.`, 400));
  }

  const newSession = await rescheduleSession(session, req.body, req.user._id);

  sendResponse(res, 200, {
    message: 'Session rescheduled successfully.',
    data: { newSession, oldSessionId: session._id },
  });
});

/**
 * PATCH /api/v1/sessions/:id/complete
 * Marks a session as completed and records attendance.
 */
const completeSession = catchAsync(async (req, res, next) => {
  const session = await Session.findById(req.params.id);
  if (!session) return next(new AppError('No session found with that id.', 404));

  session.status = 'completed';
  if (Array.isArray(req.body.attendees)) {
    session.attendees = req.body.attendees;
  }
  if (req.body.notes) session.notes = req.body.notes;

  await session.save();
  sendResponse(res, 200, { message: 'Session marked as completed.', data: { session } });
});

/**
 * PATCH /api/v1/sessions/:id/cancel
 */
const cancelSession = catchAsync(async (req, res, next) => {
  const session = await Session.findByIdAndUpdate(
    req.params.id,
    { status: 'cancelled' },
    { new: true }
  );
  if (!session) return next(new AppError('No session found with that id.', 404));
  sendResponse(res, 200, { message: 'Session cancelled.', data: { session } });
});

module.exports = {
  createSession,
  getAllSessions,
  getSession,
  reschedule,
  completeSession,
  cancelSession,
};
