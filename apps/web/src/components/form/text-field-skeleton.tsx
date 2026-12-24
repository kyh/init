import { Skeleton } from "@repo/ui/components/skeleton";

interface TextFieldSkeletonProps {
  label: string;
  description?: string;
}

/** A `TextField` whose value is still loading: its words are real, so they wrap the same way. */
export const TextFieldSkeleton = ({ label, description }: TextFieldSkeletonProps) => (
  <div className="flex w-full flex-col gap-1 text-sm">
    <span className="leading-snug font-medium">{label}</span>
    <Skeleton className="h-9 w-full" />
    {description === undefined ? null : (
      <span className="text-muted-foreground leading-normal">{description}</span>
    )}
  </div>
);
