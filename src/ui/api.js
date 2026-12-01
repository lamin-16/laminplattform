import { mock } from './mock.js';

// داخل Electron: window.api (من preload.js) — خارجه: بيانات تجريبية للمعاينة
export const isPreview = !window.api;
export const api = window.api || mock;
