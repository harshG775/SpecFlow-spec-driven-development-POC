import { statusTone } from "@/lib/node-style";
import { cn } from "@/lib/utils";
import { Badge } from "./ui/badge";

export function StatusBadge({ status, className }: { status: string; className?: string }) {
    switch (statusTone(status)) {
        case "good":
            return (
                <Badge variant="default" className={className}>
                    {status}
                </Badge>
            );
        case "bad":
            return (
                <Badge variant="destructive" className={className}>
                    {status}
                </Badge>
            );
        case "active":
            return (
                <Badge variant="secondary" className={cn("animate-pulse", className)}>
                    {status}
                </Badge>
            );
        case "neutral":
            return (
                <Badge variant="outline" className={className}>
                    {status}
                </Badge>
            );
    }
}
