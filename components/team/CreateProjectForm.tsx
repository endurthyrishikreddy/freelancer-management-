"use client";

import { useActionState, useState } from "react";
import { Plus } from "lucide-react";
import {
  createProjectAction,
  type ActionState,
} from "@/app/(team)/dashboard/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type ClientOption = {
  id: string;
  full_name: string | null;
};

const initialState: ActionState = { ok: false };

export function CreateProjectForm({ clients }: { clients: ClientOption[] }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    createProjectAction,
    initialState,
  );

  if (!open) {
    return (
      <Button
        type="button"
        className="min-h-11 px-4 text-sm"
        onClick={() => setOpen(true)}
      >
        <Plus className="mr-2 h-4 w-4" />
        New project
      </Button>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Create a project</CardTitle>
        <CardDescription>
          Link a project to a client account so they can track progress.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {clients.length === 0 ? (
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>
              No client accounts exist yet. Have your client sign in once at{" "}
              <span className="font-medium text-foreground">/login</span> first,
              then refresh this page to assign them a project.
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Close
            </Button>
          </div>
        ) : (
          <form action={formAction} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="new-project-name">Project name</Label>
                <Input
                  id="new-project-name"
                  name="name"
                  placeholder="Bakery Online Store"
                  required
                  className="min-h-11"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-project-client">Client</Label>
                <select
                  id="new-project-client"
                  name="clientId"
                  required
                  className="flex min-h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  defaultValue={clients[0]?.id ?? ""}
                >
                  {clients.map((client) => (
                    <option key={client.id} value={client.id}>
                      {client.full_name || client.id}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="new-project-description">
                Plain-language summary
              </Label>
              <Textarea
                id="new-project-description"
                name="description"
                placeholder="What are we building together?"
                rows={2}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="new-project-start">Start date</Label>
                <Input
                  id="new-project-start"
                  name="startDate"
                  type="date"
                  className="min-h-11"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-project-target">Target finish date</Label>
                <Input
                  id="new-project-target"
                  name="targetDate"
                  type="date"
                  className="min-h-11"
                />
              </div>
            </div>

            {state.message ? (
              <p
                className={`text-sm ${
                  state.ok ? "text-emerald-700" : "text-destructive"
                }`}
              >
                {state.message}
              </p>
            ) : null}

            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={pending} className="min-h-11">
                {pending ? "Creating..." : "Create project"}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}

