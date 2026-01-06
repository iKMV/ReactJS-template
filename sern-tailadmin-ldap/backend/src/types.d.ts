export {}; // keep as module

declare global {
  namespace Express {
    interface Request {
      user?: any;
    }
  }
}
