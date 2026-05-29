import '@testing-library/jest-dom/jest-globals';
import { TextDecoder, TextEncoder } from 'util';

Object.assign(globalThis, {
  TextDecoder,
  TextEncoder,
});

if (typeof MouseEvent !== 'undefined' && typeof PointerEvent === 'undefined') {
  globalThis.PointerEvent = MouseEvent as typeof PointerEvent;
}
