export type ActionState = {
  ok: boolean;
  message: string;
  fieldErrors: Record<string, string[]>;
  terminal?: boolean;
};

export const initialActionState: ActionState = {
  ok: false,
  message: '',
  fieldErrors: {},
};
