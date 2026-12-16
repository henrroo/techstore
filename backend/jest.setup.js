// ESM-mode Jest does not inject the `jest` object as a global; expose it so specs can use jest.fn().
import { jest } from '@jest/globals';

globalThis.jest = jest;
