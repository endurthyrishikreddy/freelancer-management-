"use client";

import { useActionState } from "react";
import type { Tables } from "@/lib/supabase/types";
import {
  updateProjectAction,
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

const initialState: ActionState = { ok: false };

export function ProjectDetailsForm({
  project,
}: {
  project: Tables<"projects">;
}) {
  const [state, formAction, pending] = useActionState(
    updateProjectAction,
    initialState,
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Project details</CardTitle>
        <CardDescription>
          Changes here update what the client sees on their project overview.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-4">
          <input type="hidden" name="projectId" value={project.id} />

          <div className="space-y-2">
            <Label htmlFor="project-name">Project name</Label>
            <Input
              id="project-name"
              name="name"
              defaultValue={project.name}
              required
              className="min-h-11"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="project-description">Description</Label>
            <Textarea
              id="project-description"
              name="description"
              defaultValue={project.description ?? ""}
              rows={2}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="project-start-date">Start date</Label>
              <Input
                id="project-start-date"
                name="startDate"
                type="date"
                defaultValue={project.start_date ?? ""}
                className="min-h-11"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="project-target-date">Target finish date</Label>
              <Input
                id="project-target-date"
                name="targetDate"
                type="date"
                defaultValue={project.target_date ?? ""}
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

          <Button type="submit" disabled={pending} className="min-h-11">
            {pending ? "Saving..." : "Save project details"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

