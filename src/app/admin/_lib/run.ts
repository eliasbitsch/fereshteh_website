import { toast } from "sonner";
import { messageOf } from "./api";

interface RunOptions {
  /** What did not work, e.g. "The new order was not saved". */
  failure: string;
  success?: string;
  undo?: () => void;
}

/** Runs a change that is saved right away and reports the result. */
export async function run(
  task: () => Promise<unknown>,
  { failure, success, undo }: RunOptions
): Promise<boolean> {
  try {
    await task();
    if (success) {
      toast.success(success, {
        action: undo ? { label: "Undo", onClick: undo } : undefined,
        duration: undo ? 10_000 : undefined,
      });
    }
    return true;
  } catch (error) {
    toast.error(failure, {
      description: messageOf(error),
      duration: Number.POSITIVE_INFINITY,
      closeButton: true,
      action: {
        label: "Try again",
        onClick: () => run(task, { failure, success, undo }),
      },
    });
    return false;
  }
}
