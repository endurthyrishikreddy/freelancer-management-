"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUserAndProfile } from "@/lib/auth";

export type ActionState = {
  ok: boolean;
  message?: string;
  projectId?: string;
};

const optionalDate = z
  .string()
  .trim()
  .refine((val) => val === "" || /^\d{4}-\d{2}-\d{2}$/.test(val), {
    message: "Use YYYY-MM-DD date format.",
  })
  .transform((val) => (val === "" ? null : val));

const optionalText = z
  .string()
  .trim()
  .transform((val) => (val === "" ? null : val));

const createProjectSchema = z.object({
  name: z.string().trim().min(2, "Project name must be at least 2 characters.").max(120),
  description: optionalText,
  clientId: z.string().uuid("Please choose a valid client."),
  startDate: optionalDate,
  targetDate: optionalDate,
});

const updateProjectSchema = z.object({
  projectId: z.string().uuid(),
  name: z.string().trim().min(2, "Project name must be at least 2 characters.").max(120),
  description: optionalText,
  startDate: optionalDate,
  targetDate: optionalDate,
});

const milestoneStatusSchema = z.enum(["todo", "in_progress", "done"]);

const createMilestoneSchema = z.object({
  projectId: z.string().uuid(),
  title: z.string().trim().min(2, "Milestone title is required.").max(140),
  details: optionalText,
  status: milestoneStatusSchema,
  dueDate: optionalDate,
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
});

const updateMilestoneSchema = z.object({
  milestoneId: z.string().uuid(),
  projectId: z.string().uuid(),
  title: z.string().trim().min(2, "Milestone title is required.").max(140),
  details: optionalText,
  status: milestoneStatusSchema,
  dueDate: optionalDate,
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
});

const milestoneStatusUpdateSchema = z.object({
  milestoneId: z.string().uuid(),
  projectId: z.string().uuid(),
  status: milestoneStatusSchema,
});

const deleteMilestoneSchema = z.object({
  milestoneId: z.string().uuid(),
  projectId: z.string().uuid(),
});

async function requireTeam() {
  const { supabase, user, profile } = await getCurrentUserAndProfile();
  if (!user || profile?.role !== "team") {
    return null;
  }
  return { supabase, user };
}

export async function createProjectAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const auth = await requireTeam();
  if (!auth) {
    return { ok: false, message: "Only team members can create projects." };
  }

  const parsed = createProjectSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description") ?? "",
    clientId: formData.get("clientId"),
    startDate: formData.get("startDate") ?? "",
    targetDate: formData.get("targetDate") ?? "",
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Please check the project details.",
    };
  }

  const { data, error } = await auth.supabase
    .from("projects")
    .insert({
      name: parsed.data.name,
      description: parsed.data.description,
      client_id: parsed.data.clientId,
      start_date: parsed.data.startDate,
      target_date: parsed.data.targetDate,
    })
    .select("id")
    .single();

  if (error || !data) {
    return {
      ok: false,
      message: "Could not create the project. Please check that the client is valid.",
    };
  }

  revalidatePath("/dashboard");
  return { ok: true, message: "Project created.", projectId: data.id };
}

export async function updateProjectAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const auth = await requireTeam();
  if (!auth) {
    return { ok: false, message: "Only team members can edit projects." };
  }

  const parsed = updateProjectSchema.safeParse({
    projectId: formData.get("projectId"),
    name: formData.get("name"),
    description: formData.get("description") ?? "",
    startDate: formData.get("startDate") ?? "",
    targetDate: formData.get("targetDate") ?? "",
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Please check the project details.",
    };
  }

  const { error } = await auth.supabase
    .from("projects")
    .update({
      name: parsed.data.name,
      description: parsed.data.description,
      start_date: parsed.data.startDate,
      target_date: parsed.data.targetDate,
    })
    .eq("id", parsed.data.projectId);

  if (error) {
    return { ok: false, message: "Could not save project changes." };
  }

  revalidatePath("/dashboard");
  revalidatePath(`/dashboard/projects/${parsed.data.projectId}`);
  revalidatePath(`/project/${parsed.data.projectId}`);
  return { ok: true, message: "Project saved." };
}

export async function createMilestoneAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const auth = await requireTeam();
  if (!auth) {
    return { ok: false, message: "Only team members can add milestones." };
  }

  const parsed = createMilestoneSchema.safeParse({
    projectId: formData.get("projectId"),
    title: formData.get("title"),
    details: formData.get("details") ?? "",
    status: formData.get("status") ?? "todo",
    dueDate: formData.get("dueDate") ?? "",
    sortOrder: formData.get("sortOrder") ?? 0,
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Please check the milestone details.",
    };
  }

  const { error } = await auth.supabase.from("milestones").insert({
    project_id: parsed.data.projectId,
    title: parsed.data.title,
    details: parsed.data.details,
    status: parsed.data.status,
    due_date: parsed.data.dueDate,
    sort_order: parsed.data.sortOrder,
  });

  if (error) {
    return { ok: false, message: "Could not add milestone." };
  }

  revalidatePath("/dashboard");
  revalidatePath(`/dashboard/projects/${parsed.data.projectId}`);
  revalidatePath(`/project/${parsed.data.projectId}`);
  return { ok: true, message: "Milestone added." };
}

export async function updateMilestoneAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const auth = await requireTeam();
  if (!auth) {
    return { ok: false, message: "Only team members can edit milestones." };
  }

  const parsed = updateMilestoneSchema.safeParse({
    milestoneId: formData.get("milestoneId"),
    projectId: formData.get("projectId"),
    title: formData.get("title"),
    details: formData.get("details") ?? "",
    status: formData.get("status") ?? "todo",
    dueDate: formData.get("dueDate") ?? "",
    sortOrder: formData.get("sortOrder") ?? 0,
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Please check the milestone details.",
    };
  }

  const { error } = await auth.supabase
    .from("milestones")
    .update({
      title: parsed.data.title,
      details: parsed.data.details,
      status: parsed.data.status,
      due_date: parsed.data.dueDate,
      sort_order: parsed.data.sortOrder,
    })
    .eq("id", parsed.data.milestoneId)
    .eq("project_id", parsed.data.projectId);

  if (error) {
    return { ok: false, message: "Could not update milestone." };
  }

  revalidatePath("/dashboard");
  revalidatePath(`/dashboard/projects/${parsed.data.projectId}`);
  revalidatePath(`/project/${parsed.data.projectId}`);
  return { ok: true, message: "Milestone updated." };
}

export async function updateMilestoneStatusAction(
  formData: FormData,
): Promise<ActionState> {
  const auth = await requireTeam();
  if (!auth) {
    return { ok: false, message: "Only team members can update milestones." };
  }

  const parsed = milestoneStatusUpdateSchema.safeParse({
    milestoneId: formData.get("milestoneId"),
    projectId: formData.get("projectId"),
    status: formData.get("status"),
  });

  if (!parsed.success) {
    return { ok: false, message: "Invalid milestone status." };
  }

  const { error } = await auth.supabase
    .from("milestones")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.milestoneId)
    .eq("project_id", parsed.data.projectId);

  if (error) {
    return { ok: false, message: "Could not update milestone status." };
  }

  revalidatePath("/dashboard");
  revalidatePath(`/dashboard/projects/${parsed.data.projectId}`);
  revalidatePath(`/project/${parsed.data.projectId}`);
  return { ok: true };
}

export async function deleteMilestoneAction(
  formData: FormData,
): Promise<ActionState> {
  const auth = await requireTeam();
  if (!auth) {
    return { ok: false, message: "Only team members can delete milestones." };
  }

  const parsed = deleteMilestoneSchema.safeParse({
    milestoneId: formData.get("milestoneId"),
    projectId: formData.get("projectId"),
  });

  if (!parsed.success) {
    return { ok: false, message: "Invalid milestone." };
  }

  const { error } = await auth.supabase
    .from("milestones")
    .delete()
    .eq("id", parsed.data.milestoneId)
    .eq("project_id", parsed.data.projectId);

  if (error) {
    return { ok: false, message: "Could not delete milestone." };
  }

  revalidatePath("/dashboard");
  revalidatePath(`/dashboard/projects/${parsed.data.projectId}`);
  revalidatePath(`/project/${parsed.data.projectId}`);
  return { ok: true };
}

