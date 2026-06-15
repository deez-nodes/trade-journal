import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-full w-full flex items-center justify-center py-24">
      <Card className="w-full max-w-md mx-4 bg-card border-border">
        <CardContent className="pt-6">
          <div className="flex mb-4 gap-2 items-center">
            <AlertCircle className="h-8 w-8 text-loss" />
            <h1 className="text-2xl font-bold font-mono">404 // NOT_FOUND</h1>
          </div>

          <p className="mt-4 text-sm text-muted-foreground font-mono">
            This route does not exist in the system.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
