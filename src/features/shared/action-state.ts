export type ActionState = {
  ok: boolean;
  message: string;
  fieldErrors: Record<string, string[]>;
  terminal?: boolean;
  stale?: boolean;
  currentOptionIds?: string[];
  code?: 'NOT_OPEN' | 'CLOSED' | 'NO_ATTEMPTS';
};

export const initialActionState: ActionState = {
  ok: false,
  message: '',
  fieldErrors: {},
};
