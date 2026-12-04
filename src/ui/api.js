import { mock, seedDemo } from './mock.js';

// داخل البرنامج (Electron): window.api من preload.js.
// خارجه: لا توجد بيانات. الوضع التجريبي يعمل فقط أثناء التطوير (npm run dev) ولا يدخل النسخة النهائية.
let impl = window.api || null;
if (!impl && import.meta.env.DEV) {
  seedDemo();
  impl = mock;
}

export const api = impl;
