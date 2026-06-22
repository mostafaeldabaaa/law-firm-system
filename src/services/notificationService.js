const Notification = require('../models/Notification');
const logger = require('../utils/logger');

/**
 * Creates an in-app notification. This is the single entry point used
 * by every other service (cases, sessions, tasks) so notification
 * logic stays in one place. Email/SMS/Push delivery would hook in
 * here as additional channels — wired as no-ops/log statements for
 * this implementation since they require external provider credentials.
 */
const createNotification = async ({
  recipientId,
  title,
  message,
  type = 'info',
  channel = 'in_app',
  relatedResource = null,
}) => {
  try {
    const notification = await Notification.create({
      recipient: recipientId,
      title,
      message,
      type,
      channel,
      relatedResource,
    });

    // Placeholder hooks for real-time / external channels.
    // In production: emit via Socket.io, push via Firebase FCM,
    // or send via Nodemailer/Twilio depending on `channel`.
    logger.debug(`Notification created for user ${recipientId}: ${title}`);

    return notification;
  } catch (err) {
    logger.error(`Failed to create notification: ${err.message}`);
    return null;
  }
};

const markAsRead = async (notificationId, userId) => {
  return Notification.findOneAndUpdate(
    { _id: notificationId, recipient: userId },
    { isRead: true, readAt: new Date() },
    { new: true }
  );
};

const getUnreadCount = async (userId) => {
  return Notification.countDocuments({ recipient: userId, isRead: false });
};

module.exports = { createNotification, markAsRead, getUnreadCount };
