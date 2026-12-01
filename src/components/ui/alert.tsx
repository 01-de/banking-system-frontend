import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const alertVariants = cva(
  "w-full rounded-2xl border border-border bg-card px-4 py-3 text-sm [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "text-foreground",
        success: "text-success",
        warning: "text-warning",
        destructive: "text-danger",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

interface AlertProps extends React.ComponentProps<"div">, VariantProps<typeof alertVariants> {}

function Alert({ className, variant, ...props }: AlertProps) {
  return (
    <div role="alert" className={cn(alertVariants({ variant, className }))} {...props} />
  );
}

function AlertDescription({ className, ...props }: React.ComponentProps<"p">) {
  return <p className={cn("[&:not(:first-child)]:mt-1", className)} {...props} />;
}

export { Alert, AlertDescription, alertVariants };
