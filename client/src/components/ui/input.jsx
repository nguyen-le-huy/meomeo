import { cn } from "../../utils/cn.js";

function Input({ className, type = "text", ...props }) {
  return (
    <input
      className={cn(
        "flex h-11 w-full rounded-md border border-[#c8c4be] bg-canvas px-3.5 py-2 text-sm text-coal outline-none transition placeholder:text-ink-muted/70 focus:border-coral focus:ring-1 focus:ring-coral disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#2e2b27] dark:bg-[#1a1917] dark:text-[#faf9f5] dark:placeholder:text-[#a09d96]/60",
        className,
      )}
      type={type}
      {...props}
    />
  );
}

export { Input };
