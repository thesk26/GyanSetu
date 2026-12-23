require('dotenv').config();

const app = require('./app');
const { startTimetableReminderScheduler } = require('./services/timetableReminderService');

const PORT = process.env.PORT || 5000;

app.listen(PORT, '0.0.0.0', () => {
    console.log(`GyanSetu API server running on port ${PORT}`);
    startTimetableReminderScheduler();
});