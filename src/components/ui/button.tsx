import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap font-bold uppercase tracking-widest text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
  {
    variants: {
      variant: {
        default: "bg-brand-black text-white hover:bg-gray-800",
        gold: "bg-brand-gold text-brand-black hover:bg-yellow-500",
        outline: "border border-brand-black bg-transparent hover:bg-brand-black hover:text-white",
        ghost: "hover:bg-gray-100 text-gray-700",
        destructive: "bg-brand-red text-white hover:bg-red-700",
        link: "text-brand-black underline-offset-4 hover:underline normal-case font-normal tracking-normal",
      },
      size: {
        default: "h-10 px-6 py-2.5",
        sm: "h-8 px-4 py-2",
        lg: "h-12 px-8 py-3 text-sm",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
