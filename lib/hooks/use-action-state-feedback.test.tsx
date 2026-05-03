import { render, waitFor } from '@testing-library/react';
import { jest } from '@jest/globals';
import { toast } from 'sonner';

import {
  type ActionFeedbackState,
  useActionStateFeedback,
} from './use-action-state-feedback';

function FeedbackProbe({
  onSuccess,
  showErrorToast,
  showSuccessToast,
  state,
}: {
  onSuccess?: ((message: string) => void) | undefined;
  showErrorToast?: boolean | undefined;
  showSuccessToast?: boolean | undefined;
  state: ActionFeedbackState;
}) {
  useActionStateFeedback(state, {
    onSuccess,
    showErrorToast,
    showSuccessToast,
  });

  return null;
}

describe('useActionStateFeedback', () => {
  const successToastSpy = jest.spyOn(toast, 'success');
  const errorToastSpy = jest.spyOn(toast, 'error');

  beforeEach(() => {
    successToastSpy.mockReset();
    errorToastSpy.mockReset();
    successToastSpy.mockImplementation(() => 'success-toast');
    errorToastSpy.mockImplementation(() => 'error-toast');
  });

  it('shows one success toast for a repeated success state', async () => {
    const onSuccess = jest.fn();
    const successState: ActionFeedbackState = {
      message: 'Compte ajouté.',
      status: 'success',
    };

    const { rerender } = render(
      <FeedbackProbe state={successState} onSuccess={onSuccess} />,
    );

    await waitFor(() => {
      expect(successToastSpy).toHaveBeenCalledWith('Compte ajouté.');
    });

    rerender(<FeedbackProbe state={successState} onSuccess={onSuccess} />);

    expect(successToastSpy).toHaveBeenCalledTimes(1);
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });

  it('handles a later success state with the same message', async () => {
    const firstSuccessState: ActionFeedbackState = {
      message: 'Valorisations enregistrées.',
      status: 'success',
    };
    const secondSuccessState: ActionFeedbackState = {
      message: 'Valorisations enregistrées.',
      status: 'success',
    };

    const { rerender } = render(<FeedbackProbe state={firstSuccessState} />);

    await waitFor(() => {
      expect(successToastSpy).toHaveBeenCalledTimes(1);
    });

    rerender(<FeedbackProbe state={secondSuccessState} />);

    await waitFor(() => {
      expect(successToastSpy).toHaveBeenCalledTimes(2);
    });
  });

  it('can show an error toast without showing a success toast', async () => {
    render(
      <FeedbackProbe
        state={{ message: 'Action impossible.', status: 'error' }}
        showErrorToast
      />,
    );

    await waitFor(() => {
      expect(errorToastSpy).toHaveBeenCalledWith('Action impossible.');
    });

    expect(successToastSpy).not.toHaveBeenCalled();
  });

  it('can suppress the success toast while still running success work', async () => {
    const onSuccess = jest.fn();

    render(
      <FeedbackProbe
        state={{ message: 'Compte archivé.', status: 'success' }}
        onSuccess={onSuccess}
        showSuccessToast={false}
      />,
    );

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledWith('Compte archivé.');
    });

    expect(successToastSpy).not.toHaveBeenCalled();
  });
});
