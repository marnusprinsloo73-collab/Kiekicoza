declare module 'express-session' {
  interface SessionData {
    userId: number;
    userRole: string;
    pendingOrderId: string;
  }
}

export {};