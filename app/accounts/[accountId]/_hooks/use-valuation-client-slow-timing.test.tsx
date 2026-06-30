import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';

import { VALUATION_CLIENT_SLOW_LOG_ENDPOINT } from '@/lib/observability/valuation-client-slow-log';

import { useValuationClientSlowTiming } from './use-valuation-client-slow-timing';

const sendBeaconMock = jest.fn<(...args: unknown[]) => boolean>();

describe('useValuationClientSlowTiming', () => {
  beforeEach(() => {
    sendBeaconMock.mockReset();
    sendBeaconMock.mockReturnValue(true);
    Object.defineProperty(navigator, 'sendBeacon', {
      configurable: true,
      value: sendBeaconMock,
    });
  });

  it('does not report pending pagehide samples below the slow threshold', () => {
    let now = 0;
    const performanceNowSpy = jest
      .spyOn(performance, 'now')
      .mockImplementation(() => now);

    try {
      render(<TimingProbe />);

      fireEvent.click(screen.getByRole('button', { name: 'submit' }));
      now = 1_000;
      window.dispatchEvent(new Event('pagehide'));

      expect(sendBeaconMock).not.toHaveBeenCalled();
    } finally {
      performanceNowSpy.mockRestore();
    }
  });

  it('reports a privacy-safe pending pagehide sample after the slow threshold', async () => {
    let now = 0;
    const performanceNowSpy = jest
      .spyOn(performance, 'now')
      .mockImplementation(() => now);

    try {
      render(<TimingProbe />);

      fireEvent.click(screen.getByRole('button', { name: 'submit' }));
      now = 7_000;
      window.dispatchEvent(new Event('pagehide'));

      await waitFor(() => expect(sendBeaconMock).toHaveBeenCalledTimes(1));
    } finally {
      performanceNowSpy.mockRestore();
    }

    expect(sendBeaconMock).toHaveBeenCalledWith(
      VALUATION_CLIENT_SLOW_LOG_ENDPOINT,
      expect.any(Blob),
    );

    const payload = await readBeaconPayload(
      sendBeaconMock.mock.calls[0]![1] as unknown as Blob,
    );

    expect(payload).toEqual(
      expect.objectContaining({
        operation: 'create',
        outcome: 'pagehide_pending',
        timings: expect.objectContaining({
          submitToPendingMs: 0,
          totalMs: 7000,
        }),
      }),
    );
    expect(payload).not.toHaveProperty('accountId');
    expect(payload).not.toHaveProperty('profileId');
    expect(payload).not.toHaveProperty('value');
  });
});

function TimingProbe() {
  const [pending, setPending] = useState(false);
  const timing = useValuationClientSlowTiming('create', pending, 'idle');

  return (
    <button
      type="button"
      onClick={() => {
        timing.markSubmit();
        setPending(true);
      }}
    >
      submit
    </button>
  );
}

async function readBeaconPayload(blob: Blob) {
  return JSON.parse(await readBlobText(blob)) as Record<string, unknown>;
}

function readBlobText(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();

    reader.onerror = () => reject(reader.error);
    reader.onload = () => resolve(String(reader.result));
    reader.readAsText(blob);
  });
}
