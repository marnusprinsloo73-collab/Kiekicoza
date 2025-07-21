// Event status utility functions for dynamic status calculation
export function calculateEventStatus(startDate: string | Date, endDate: string | Date): string {
  const now = new Date();
  const start = new Date(startDate);
  const end = new Date(endDate);
  
  if (now < start) {
    return "upcoming";
  } else if (now >= start && now <= end) {
    return "in progress";
  } else {
    return "passed";
  }
}

export function updateEventStatus(event: any): any {
  if (!event.startDate || !event.endDate) {
    return event;
  }
  
  const dynamicStatus = calculateEventStatus(event.startDate, event.endDate);
  
  return {
    ...event,
    status: dynamicStatus
  };
}

export function updateEventsStatus(events: any[]): any[] {
  return events.map(updateEventStatus);
}