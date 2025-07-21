// Test the event status calculation directly
const { calculateEventStatus } = require('./server/event-status-utils.ts');

const now = new Date();
console.log('Current date:', now.toISOString());
console.log('Current date (readable):', now.toLocaleString());
console.log();

// Test data from actual events 
const testEvents = [
  {
    name: "Elsie Coetzer Hokkie Skool",
    startDate: "2025-07-17T10:00:00.000Z",
    endDate: "2025-07-19T16:00:00.000Z"
  },
  {
    name: "Sannieshof Rugby",
    startDate: "2025-06-06T22:00:00.000Z", 
    endDate: "2025-06-06T22:00:00.000Z"
  },
  {
    name: "Test Upcoming Event",
    startDate: "2025-07-25T10:00:00.000Z",
    endDate: "2025-07-27T16:00:00.000Z"
  },
  {
    name: "Test Active Event", 
    startDate: "2025-07-20T10:00:00.000Z",
    endDate: "2025-07-23T16:00:00.000Z"
  }
];

testEvents.forEach(event => {
  const status = calculateEventStatus(event.startDate, event.endDate);
  console.log(`${event.name}:`);
  console.log(`  Start: ${new Date(event.startDate).toLocaleString()}`);
  console.log(`  End:   ${new Date(event.endDate).toLocaleString()}`);
  console.log(`  Status: ${status}`);
  console.log();
});