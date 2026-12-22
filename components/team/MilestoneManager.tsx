"use client";

import { useActionState, useState, useTransition } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import type { Tables } from "@/lib/supabase/types";
import { formatPlainDate, MILESTONE_STATUS_LABELS } from "@/lib/format";
import {
  createMilestoneAction,
  deleteMilestoneAction,
  updateMilestoneAction,
  updateMilestoneStatusAction,
  type ActionState,
} from "@/app/(team)/dashboard/actions";
import { Badge } from "@/components/ui/badge";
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

type Milestone = Tables<"milestones">;

const initialState: ActionState = { ok: false };

function MilestoneEditRow({
  milestone,
  onDone,
}: {
  milestone: Milestone;
  onDone: () => void;
}) {
  const [state, formAction, pending] = useActionState(
    updateMilestoneAction,
    initialState,
  );

  return (
    <form
      action={formAction}
      className="space-y-3 rounded-lg border bg-muted/20 p-4"
    >
      <input type="hidden" name="milestoneId" value={milestone.id} />
      <input type="hidden" name="projectId" value={milestone.project_id} />

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`edit-title-${milestone.id}`}>Title</Label>
          <Input
            id={`edit-title-${milestone.id}`}
            name="title"
            defaultValue={milestone.title}
            required
            className="min-h-11"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`edit-status-${milestone.id}`}>Status</Label>
          <select
            id={`edit-status-${milestone.id}`}
            name="status"
            defaultValue={milestone.status}
            className="flex min-h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="todo">{MILESTONE_STATUS_LABELS.todo}</option>
            <option value="in_progress">
              {MILESTONE_STATUS_LABELS.in_progress}
            </option>
            <option value="done">{MILESTONE_STATUS_LABELS.done}</option>
          </select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`edit-details-${milestone.id}`}>Details</Label>
        <Textarea
          id={`edit-details-${milestone.id}`}
          name="details"
          defaultValue={milestone.details ?? ""}
          rows={2}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`edit-due-${milestone.id}`}>Due date</Label>
          <Input
            id={`edit-due-${milestone.id}`}
            name="dueDate"
            type="date"
            defaultValue={milestone.due_date ?? ""}
            className="min-h-11"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`edit-order-${milestone.id}`}>Order</Label>
          <Input
            id={`edit-order-${milestone.id}`}
            name="sortOrder"
            type="number"
            min={0}
            defaultValue={milestone.sort_order}
            className="min-h-11"
          />
        </div>
      </div>

      {state.message ? (
        <p
          className={`text-sm ${state.ok ? "text-emerald-700" : "text-destructive"
            }`}
        >
          {state.message}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending} className="min-h-11">
          {pending ? "Saving..." : "Save changes"}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={onDone}
        >
          Close
        </Button>
      </div>
    </form>
  );
}

function MilestoneRow({ milestone }: { milestone: Milestone }) {
  const [editing, setEditing] = useState(false);
  const [isPending, startTransition] = useTransition();

  if (editing) {
    return (
      <MilestoneEditRow
        milestone={milestone}
        onDone={() => setEditing(false)}
      />
    );
  }

  function handleQuickStatus(nextStatus: Milestone["status"]) {
    const fd = new FormData();
    fd.set("milestoneId", milestone.id);
    fd.set("projectId", milestone.project_id);
    fd.set("status", nextStatus);
    startTransition(async () => {
      await updateMilestoneStatusAction(fd);
    });
  }

  function handleDelete() {
    const fd = new FormData();
    fd.set("milestoneId", milestone.id);
    fd.set("projectId", milestone.project_id);
    startTransition(async () => {
      await deleteMilestoneAction(fd);
    });
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-mono text-muted-foreground">
            #{milestone.sort_order}
          </span>
          <h3 className="text-base font-semibold">{milestone.title}</h3>
          <Badge variant="outline">
            {MILESTONE_STATUS_LABELS[milestone.status]}
          </Badge>
        </div>
        {milestone.details ? (
          <p className="text-sm text-muted-foreground">{milestone.details}</p>
        ) : null}
        {milestone.due_date ? (
          <p className="text-xs text-muted-foreground">
            Target date: {formatPlainDate(milestone.due_date)}
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(["todo", "in_progress", "done"] as const).map((status) => (
          <Button
            key={status}
            type="button"
            size="sm"
            variant={milestone.status === status ? "default" : "outline"}
            disabled={isPending || milestone.status === status}
            className="min-h-10"
            onClick={() => handleQuickStatus(status)}
          >
            {MILESTONE_STATUS_LABELS[status]}
          </Button>
        ))}
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="min-h-10"
          onClick={() => setEditing(true)}
          aria-label={`Edit ${milestone.title}`}
        >
          <Pencil className="h-4 w-4" />
        </Button>
        <Button
          type="button"
          size="sm"
          variant="destructive"
          disabled={isPending}
          className="min-h-10"
          onClick={handleDelete}
          aria-label={`Delete ${milestone.title}`}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

export function MilestoneManager({
  projectId,
  milestones,
}: {
  projectId: string;
  milestones: Milestone[];
}) {
  const [addState, addAction, addPending] = useActionState(
    createMilestoneAction,
    initialState,
  );
  const nextOrder =
    milestones.length > 0
      ? Math.max(...milestones.map((m) => m.sort_order)) + 1
      : 1;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Milestones</CardTitle>
          <CardDescription>
            Keep the steps in plain language so the client knows what is done
            and what is next.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {milestones.length === 0 ? (
            <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
              No milestones yet. Add the first step below.
            </p>
          ) : (
            milestones.map((milestone) => (
              <MilestoneRow key={milestone.id} milestone={milestone} />
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Add a milestone</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={addAction} className="space-y-4">
            <input type="hidden" name="projectId" value={projectId} />

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="new-milestone-title">Step title</Label>
                <Input
                  id="new-milestone-title"
                  name="title"
                  placeholder="Design homepage and navigation"
                  required
                  className="min-h-11"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-milestone-status">Status</Label>
                <select
                  id="new-milestone-status"
                  name="status"
                  defaultValue="todo"
                  className="flex min-h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="todo">{MILESTONE_STATUS_LABELS.todo}</option>
                  <option value="in_progress">
                    {MILESTONE_STATUS_LABELS.in_progress}
                  </option>
                  <option value="done">{MILESTONE_STATUS_LABELS.done}</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="new-milestone-details">Details (optional)</Label>
              <Textarea
                id="new-milestone-details"
                name="details"
                placeholder="Plain-language note about what this step includes."
                rows={2}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="new-milestone-due">Target date (optional)</Label>
                <Input
                  id="new-milestone-due"
                  name="dueDate"
                  type="date"
                  className="min-h-11"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-milestone-order">Order</Label>
                <Input
                  id="new-milestone-order"
                  name="sortOrder"
                  type="number"
                  min={0}
                  defaultValue={nextOrder}
                  className="min-h-11"
                />
              </div>
            </div>

            {addState.message ? (
              <p
                className={`text-sm ${addState.ok ? "text-emerald-700" : "text-destructive"
                  }`}
              >
                {addState.message}
              </p>
            ) : null}

            <Button type="submit" disabled={addPending} className="min-h-11">
              <Plus className="mr-2 h-4 w-4" />
              {addPending ? "Adding..." : "Add milestone"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

