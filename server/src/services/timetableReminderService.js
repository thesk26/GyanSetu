const prisma = require('../config/prisma');
const firebaseMessaging = require('./firebaseMessagingService');

function dateTimeInKolkata(entry) {
  const datePart = entry.date.toISOString().slice(0, 10);
  const [hours, minutes] = entry.startTime.split(':').map(Number);
  const utc = new Date(`${datePart}T${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:00+05:30`);
  return utc;
}

async function runOnce() {
  const now = new Date();
  const entries = await prisma.timetableEntry.findMany({
    where: { status: { not: 'CANCELLED' }, date: { gte: new Date(now.toISOString().slice(0, 10) + 'T00:00:00.000Z') } },
    include: { subjectOffering: { include: { subject: true } } },
  });

  for (const entry of entries) {
    const scheduledAt = new Date(dateTimeInKolkata(entry).getTime() - 5 * 60 * 1000);
    if (scheduledAt > new Date(now.getTime() + 60 * 1000) || scheduledAt < new Date(now.getTime() - 10 * 60 * 1000)) continue;

    const enrollments = await prisma.academicEnrollment.findMany({
      where: {
        collegeBranchId: entry.collegeBranchId,
        semesterId: entry.semesterId,
        ...(entry.divisionId ? { divisionId: entry.divisionId } : {}),
        studentProfile: { collegeId: entry.collegeId },
      },
      include: { studentProfile: { include: { user: true } } },
    });

    for (const enrollment of enrollments) {
      const user = enrollment.studentProfile?.user;
      if (!user?.isActive) continue;
      const reminderKey = `${entry.id}:${user.id}:5MIN`;
      try {
        await prisma.timetableReminder.create({
          data: { timetableId: entry.id, userId: user.id, reminderKey, scheduledAt },
        });
      } catch (error) {
        if (error.code !== 'P2002') console.warn('Timetable reminder scheduling failed:', error.message);
        continue;
      }

      const reminder = await prisma.timetableReminder.findUnique({ where: { reminderKey } });
      const subjectName = entry.subjectOffering?.subject?.title || 'Class';
      const classType = entry.classType === 'PRACTICAL' ? 'practical' : entry.classType === 'LECTURE' ? 'lecture' : 'class';
      const roomText = entry.room ? ` Room: ${entry.room}.` : '';
      const title = 'Class starts in 5 minutes';
      const message = `Your ${subjectName} ${classType} starts in 5 minutes.${roomText}`;

      const notification = await prisma.notification.create({
        data: {
          title,
          message,
          type: 'SYSTEM',
          recipients: { create: [{ userId: user.id }] },
        },
        include: { recipients: true },
      });
      const recipient = notification.recipients[0];
      const devices = await prisma.deviceRegistration.findMany({ where: { userId: user.id, isActive: true }, select: { token: true } });
      if (!devices.length) continue;
      try {
        const result = await firebaseMessaging.sendToTokens(devices.map(device => device.token), {
          title,
          message,
          type: 'SYSTEM',
          notificationId: notification.id,
          data: { timetableId: entry.id },
        });
        await prisma.notificationRecipient.update({ where: { id: recipient.id }, data: result.successCount > 0 ? { deliveryStatus: 'ACCEPTED', acceptedAt: new Date() } : { deliveryStatus: 'FAILED', deliveryError: 'FCM failure' } });
        await prisma.timetableReminder.update({ where: { id: reminder.id }, data: { sentAt: new Date(), status: result.successCount > 0 ? 'ACCEPTED' : 'FAILED' } });
        if (result.invalidTokens.length) await prisma.deviceRegistration.updateMany({ where: { token: { in: result.invalidTokens } }, data: { isActive: false } });
      } catch (error) {
        await prisma.notificationRecipient.update({ where: { id: recipient.id }, data: { deliveryStatus: 'FAILED', deliveryError: 'FCM delivery unavailable' } });
        await prisma.timetableReminder.update({ where: { id: reminder.id }, data: { status: 'FAILED', error: 'FCM delivery unavailable' } });
      }
    }
  }
}

function startTimetableReminderScheduler() {
  runOnce().catch(error => console.warn('Timetable reminder scheduler initial run failed:', error.message));
  return setInterval(() => {
    runOnce().catch(error => console.warn('Timetable reminder scheduler failed:', error.message));
  }, 60 * 1000);
}

module.exports = { startTimetableReminderScheduler, runOnce };
