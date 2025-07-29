declare module 'express-session' {
  interface SessionData {
    userId: number;
    userRole: string;
    role: string;
    pendingOrderId: string;
    verifiedSchoolEvents: string[];
  }
}

export {};