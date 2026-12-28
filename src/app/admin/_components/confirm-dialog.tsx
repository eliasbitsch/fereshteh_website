"use client";

import { Button } from "~/components/ui/button";
import { Modal } from "~/components/ui/modal";

interface ConfirmDialogProps {
  title: string;
  confirm: string;
  onConfirm: () => void;
  onClosed: () => void;
  children: React.ReactNode;
}

export function ConfirmDialog({
  title,
  confirm,
  onConfirm,
  onClosed,
  children,
}: ConfirmDialogProps) {
  return (
    <Modal
      footer={(close) => (
        <>
          <Button autoFocus onClick={close} variant="ghost">
            Cancel
          </Button>
          <Button
            onClick={() => {
              onConfirm();
              close();
            }}
          >
            {confirm}
          </Button>
        </>
      )}
      onClosed={onClosed}
      title={title}
      width="28rem"
    >
      <p className="text-sm leading-relaxed">{children}</p>
    </Modal>
  );
}
