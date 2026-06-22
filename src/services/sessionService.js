const Session = require('../models/Session');
const AppError = require('../utils/AppError');

/**
 * Conflict Detection.
 *
 * Two sessions for the same lawyer conflict if their time ranges overlap:
 *   existing.startTime < newEnd  AND  existing.endTime > newStart
 *
 * `excludeSessionId` is used when rescheduling an existing session,
 * so it doesn't conflict with itself.
 */
const findConflictingSession = async ({ lawyerId, startTime, endTime, excludeSessionId = null }) => {
  const query = {
    lawyer: lawyerId,
    status: { $in: ['scheduled'] }, // cancelled/completed sessions can't conflict
    startTime: { $lt: endTime },
    endTime: { $gt: startTime },
  };

  if (excludeSessionId) {
    query._id = { $ne: excludeSessionId };
  }

  return Session.findOne(query);
};

/**
 * Throws if the lawyer already has a session overlapping the given window.
 * Mirrors the business rule from the original spec:
 *   if (lawyer.hasSessionAt(date)) { throw ConflictException; }
 */
const assertNoConflict = async ({ lawyerId, startTime, endTime, excludeSessionId }) => {
  const conflict = await findConflictingSession({ lawyerId, startTime, endTime, excludeSessionId });
  if (conflict) {
    throw new AppError(
      `Lawyer already has a session ("${conflict.title}") scheduled from ${conflict.startTime.toISOString()} to ${conflict.endTime.toISOString()} that overlaps this time slot.`,
      409,
      { conflictingSessionId: conflict._id }
    );
  }
};

/**
 * Reschedules a session: creates a brand-new session document linked
 * via `rescheduledFrom`, marks the old one as 'rescheduled', and runs
 * the same conflict check as a normal creation.
 */
const rescheduleSession = async (oldSession, { startTime, endTime, location }, userId) => {
  await assertNoConflict({
    lawyerId: oldSession.lawyer,
    startTime,
    endTime,
  });

  oldSession.status = 'rescheduled';
  await oldSession.save();

  const newSession = await Session.create({
    case: oldSession.case,
    type: oldSession.type,
    title: oldSession.title,
    location: location || oldSession.location,
    startTime,
    endTime,
    lawyer: oldSession.lawyer,
    attendees: oldSession.attendees,
    rescheduledFrom: oldSession._id,
  });

  return newSession;
};

module.exports = { findConflictingSession, assertNoConflict, rescheduleSession };
