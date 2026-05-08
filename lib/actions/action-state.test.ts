import {
  actionErrorState,
  actionIdleState,
  actionSuccessState,
} from './action-state';

describe('action state helpers', () => {
  it('adds an error status while preserving domain fields', () => {
    expect(
      actionErrorState({
        focusField: 'name' as const,
        message: 'Le nom est requis',
      }),
    ).toEqual({
      focusField: 'name',
      message: 'Le nom est requis',
      status: 'error',
    });
  });

  it('adds success and idle statuses', () => {
    expect(actionSuccessState({ message: 'Enregistré' })).toEqual({
      message: 'Enregistré',
      status: 'success',
    });
    expect(actionIdleState({ message: null })).toEqual({
      message: null,
      status: 'idle',
    });
  });
});
