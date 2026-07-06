import { jest } from '@jest/globals';

const mockPosthog = {
  capture: jest.fn(),
  init: jest.fn(),
  opt_in_capturing: jest.fn(),
  opt_out_capturing: jest.fn(),
  reset: jest.fn(),
};

export { mockPosthog };
export default mockPosthog;
