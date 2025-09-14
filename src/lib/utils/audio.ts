import { AudioContextState } from "../interface";

export const ensureAudioContextResumed = async (): Promise<AudioContextState> => {
  try {
    const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!Ctx) return { state: 'running', isRunning: true };
    const ctx = new Ctx();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    return { state: ctx.state, isRunning: ctx.state === 'running' };
  } catch {
    return { state: 'suspended', isRunning: false };
  }
};

export const isAutoplayBlockedError = (err: unknown): boolean => {
  return !!(err && typeof err === 'object' && (err as any).name === 'NotAllowedError');
};

