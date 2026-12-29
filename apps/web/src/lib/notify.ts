import { toast } from "sonner";

interface NoticeOptions {
  id?: string;
  action?: { label: string; onPress: () => void };
}

function actionOf(options: NoticeOptions) {
  return options.action
    ? { label: options.action.label, onClick: options.action.onPress }
    : undefined;
}

export const notify = {
  loading: (title: string, options: NoticeOptions = {}) =>
    toast.loading(title, { id: options.id, duration: Infinity }),
  success: (title: string, options: NoticeOptions = {}) =>
    toast.success(title, { id: options.id, duration: 3_000 }),
  info: (title: string, options: NoticeOptions = {}) =>
    toast.info(title, { id: options.id, duration: 4_000 }),
  error: (title: string, options: NoticeOptions = {}) =>
    toast.error(title, { id: options.id, duration: 6_000, action: actionOf(options) }),
  dismiss: (id: string) => toast.dismiss(id),
};
