"use client";

import { Button } from "~/components/ui/button";
import { Modal } from "~/components/ui/modal";

interface ConfirmDialogProps {
  children: React.ReactNode;
  confirm: string;
  onClosed: () => void;
  onConfirm: () => void;
  title: string;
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
          <Button data-autofocus onClick={close} variant="ghost">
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
