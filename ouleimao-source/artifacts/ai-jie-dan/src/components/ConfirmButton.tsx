import { ReactNode, useState, ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type ButtonProps = ComponentProps<typeof Button>;

interface Props extends Omit<ButtonProps, "onClick"> {
  confirmTitle: ReactNode;
  confirmDescription?: ReactNode;
  confirmActionText?: string;
  cancelText?: string;
  destructive?: boolean;
  onConfirm: () => void;
  children: ReactNode;
}

export function ConfirmButton({
  confirmTitle, confirmDescription, confirmActionText = "确认",
  cancelText = "取消", destructive = false, onConfirm, children, ...buttonProps
}: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button {...buttonProps} onClick={() => setOpen(true)}>{children}</Button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirmTitle}</AlertDialogTitle>
            {confirmDescription && <AlertDialogDescription>{confirmDescription}</AlertDialogDescription>}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{cancelText}</AlertDialogCancel>
            <AlertDialogAction
              className={destructive ? "bg-destructive text-white hover:bg-red-600" : ""}
              onClick={() => { setOpen(false); onConfirm(); }}
            >{confirmActionText}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export default ConfirmButton;
