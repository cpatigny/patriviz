import { readJsonObjectResponse } from './read-json-object-response';

describe('readJsonObjectResponse', () => {
  it('returns a parsed object for a JSON object response', async () => {
    await expect(
      readJsonObjectResponse(createTextResponse('{"message":"ok"}')),
    ).resolves.toEqual({ message: 'ok' });
  });

  it('returns an empty object for an empty response body', async () => {
    await expect(
      readJsonObjectResponse(createTextResponse('')),
    ).resolves.toEqual({});
  });

  it('returns an empty object for invalid JSON', async () => {
    await expect(
      readJsonObjectResponse(createTextResponse('not json')),
    ).resolves.toEqual({});
  });
});

function createTextResponse(text: string): Response {
  return {
    text: async () => text,
  } as Response;
}
