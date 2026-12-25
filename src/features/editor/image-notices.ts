import { create } from "zustand";

interface Notice {
  id: number;
  message: string;
  role: "alert" | "status";
}
let nextId = 0;
const timers = new Map<number, ReturnType<typeof setTimeout>>();

export const useImageNotices = create<{ notices: Notice[] }>(() => ({
  notices: [],
}));

const scheduleDismiss = (id: number) => {
  const existingTimer = timers.get(id);
  if (existingTimer) {
    clearTimeout(existingTimer);
  }
  timers.set(
    id,
    setTimeout(() => dismissImageNotice(id), 6000)
  );
};

export function dismissImageNotice(id: number) {
  const existingTimer = timers.get(id);
  if (existingTimer) {
    clearTimeout(existingTimer);
    timers.delete(id);
  }
  useImageNotices.setState((state) => ({
    notices: state.notices.filter((notice) => notice.id !== id),
  }));
}

export function showImageNotice(
  message: string,
  role: Notice["role"] = "alert"
) {
  if (!message) {
    return;
  }
  const existing = useImageNotices
    .getState()
    .notices.find(
      (notice) => notice.message === message && notice.role === role
    );
  if (existing) {
    scheduleDismiss(existing.id);
    return;
  }
  nextId += 1;
  const id = nextId;
  useImageNotices.setState((state) => ({
    notices: [...state.notices, { id, message, role }],
  }));
  scheduleDismiss(id);
}
