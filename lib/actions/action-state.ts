/**
 * @fileoverview Small helpers for building server-action result states without
 * repeating status literals and nullable message boilerplate in every action.
 */

type ActionStateStatus = 'error' | 'idle' | 'success';

type ActionStateBase = {
  message: string | null;
  status: ActionStateStatus;
};

/**
 * Builds a server-action error state.
 *
 * @param state Domain-specific state fields to merge with the error status.
 * @returns The same state shape with `status: "error"`.
 */
export function actionErrorState<
  const TState extends Omit<ActionStateBase, 'status'>,
>(state: TState) {
  return {
    ...state,
    status: 'error' as const,
  };
}

/**
 * Builds a server-action success state.
 *
 * @param state Domain-specific state fields to merge with the success status.
 * @returns The same state shape with `status: "success"`.
 */
export function actionSuccessState<
  const TState extends Omit<ActionStateBase, 'status'>,
>(state: TState) {
  return {
    ...state,
    status: 'success' as const,
  };
}

/**
 * Builds a server-action idle state.
 *
 * @param state Domain-specific state fields to merge with the idle status.
 * @returns The same state shape with `status: "idle"`.
 */
export function actionIdleState<
  const TState extends Omit<ActionStateBase, 'status'>,
>(state: TState) {
  return {
    ...state,
    status: 'idle' as const,
  };
}
