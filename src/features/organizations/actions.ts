"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser, hasRole } from "@/lib/auth";
import { fail, failFromZod, friendlyDbError, ok, type ActionResult } from "@/lib/action-result";
import { emptyToNull } from "@/schemas/common";
import {
  addMemberSchema,
  MEMBERSHIP_ROLES,
  organizationSchema,
  type AddMemberInput,
  type OrganizationInput,
} from "./schemas";

function toRow(input: OrganizationInput) {
  return {
    organization_name: input.organizationName,
    organization_type: input.organizationType,
    description: emptyToNull(input.description),
    email: emptyToNull(input.email),
    phone: emptyToNull(input.phone),
    location: emptyToNull(input.location),
    website: emptyToNull(input.website),
  };
}

export async function createOrganization(input: OrganizationInput): Promise<ActionResult<{ id: string }>> {
  const user = await getSessionUser();
  if (!user) return fail("Please sign in to continue.");
  if (!hasRole(user, "organization_representative")) {
    return fail("Enable the organization representative capability on your profile first.");
  }
  const parsed = organizationSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);

  const supabase = await createClient();
  const { data, error } = await supabase.from("organizations").insert(toRow(parsed.data)).select("id").single();
  if (error || !data) return fail(friendlyDbError(error, "We could not create the organization."));

  revalidatePath("/dashboard", "layout");
  return ok({ id: data.id }, "Organization created.");
}

export async function updateOrganization(organizationId: string, input: OrganizationInput): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return fail("Please sign in to continue.");
  if (!z.uuid().safeParse(organizationId).success) return fail("Organization not found.");
  const parsed = organizationSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organizations")
    .update(toRow(parsed.data))
    .eq("id", organizationId)
    .select("id");
  if (error) return fail(friendlyDbError(error, "We could not save the organization."));
  if (!data?.length) return fail("Only organization owners and admins can edit this profile.");

  revalidatePath(`/dashboard/organizations/${organizationId}`);
  revalidatePath(`/organizations/${organizationId}`);
  return ok(null, "Organization saved.");
}

export async function deleteOrganization(organizationId: string): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return fail("Please sign in to continue.");
  if (!z.uuid().safeParse(organizationId).success) return fail("Organization not found.");

  const supabase = await createClient();
  const { count } = await supabase
    .from("spaces")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", organizationId);
  if (count && count > 0) {
    return fail("Remove or reassign this organization's spaces before deleting it.");
  }

  const { data, error } = await supabase.from("organizations").delete().eq("id", organizationId).select("id");
  if (error) return fail(friendlyDbError(error, "We could not delete the organization."));
  if (!data?.length) return fail("Only organization owners can delete the organization.");

  revalidatePath("/dashboard", "layout");
  return ok(null, "Organization deleted.");
}

export async function addOrganizationMember(input: AddMemberInput): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return fail("Please sign in to continue.");
  const parsed = addMemberSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase.rpc("add_organization_member", {
    p_organization_id: parsed.data.organizationId,
    p_email: parsed.data.email,
    p_role: parsed.data.role,
  });
  if (error) return fail(friendlyDbError(error, "We could not add that member."));

  revalidatePath(`/dashboard/organizations/${parsed.data.organizationId}`);
  return ok(null, "Member added.");
}

export async function updateOrganizationMemberRole(
  organizationId: string,
  memberId: string,
  role: string,
): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return fail("Please sign in to continue.");
  const parsed = z
    .object({ memberId: z.uuid(), role: z.enum(MEMBERSHIP_ROLES), organizationId: z.uuid() })
    .safeParse({ memberId, role, organizationId });
  if (!parsed.success) return fail("Invalid request.");

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_organization_member_role", {
    p_member_id: parsed.data.memberId,
    p_role: parsed.data.role,
  });
  if (error) return fail(friendlyDbError(error, "We could not change that role."));

  revalidatePath(`/dashboard/organizations/${organizationId}`);
  return ok(null, "Role updated.");
}

export async function removeOrganizationMember(organizationId: string, memberId: string): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return fail("Please sign in to continue.");
  if (!z.uuid().safeParse(memberId).success || !z.uuid().safeParse(organizationId).success) {
    return fail("Invalid request.");
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_organization_member", { p_member_id: memberId });
  if (error) return fail(friendlyDbError(error, "We could not remove that member."));

  revalidatePath("/dashboard", "layout");
  return ok(null, "Member removed.");
}
