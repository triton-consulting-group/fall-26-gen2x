import type { ButtonHTMLAttributes } from "react";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { pending?: boolean; pendingText?: string };

export function Button({ pending, pendingText = "Submitting…", children, className = "", disabled, ...rest }: Props) {
  return (
    <button
      {...rest}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      className={
        "inline-flex items-center justify-center rounded-md bg-foreground px-5 py-2.5 text-base font-medium text-background " +
        "transition-opacity hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-foreground/40 focus-visible:ring-offset-2 " +
        "disabled:cursor-not-allowed disabled:opacity-60 " +
        className
      }
    >
      {pending ? pendingText : children}
    </button>
  );
}
