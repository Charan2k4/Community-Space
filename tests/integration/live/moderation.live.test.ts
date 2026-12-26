import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { anon, cleanupTestData, createAdminUser, createPublishedSpace, createTestUser, localDate, SUPABASE_URL, TINY_PNG, type TestUser } from "./helpers";

let owner: TestUser;
let seeker: TestUser;
let moderator: TestUser;
let stranger: TestUser;

beforeAll(async () => {
  [owner, seeker, moderator, stranger] = await Promise.all([
    createTestUser({ role: "owner", name: "Live Owner" }),
    createTestUser({ name: "Live Seeker" }),
    createAdminUser(),
    createTestUser({ role: "owner", name: "Live Stranger" }),
  ]);
});
afterAll(cleanupTestData);

const types = async (user: TestUser) => (await user.client.from("notifications").select("type")).data?.map((n) => n.type) ?? [];

describe("live: listing approval", () => {
  it("goes public only after an administrator approves, and tells the provider", async () => {
    const id = await createPublishedSpace(owner, { listing_status: "draft", space_name: "Approval Hall" });
    expect((await owner.client.from("spaces").update({ listing_status: "pending_approval" }).eq("id", id)).error).toBeNull();
    expect((await anon.from("spaces").select("id").eq("id", id)).data).toEqual([]);
    expect((await owner.client.rpc("review_listing", { p_space_id: id, p_decision: "approved" })).error).not.toBeNull();
    expect((await moderator.client.rpc("review_listing", { p_space_id: id, p_decision: "approved" })).error).toBeNull();
    expect((await anon.from("spaces").select("id").eq("id", id)).data).toHaveLength(1);
    expect(await types(owner)).toContain("listing_approved");
    expect(await types(moderator)).toContain("listing_submitted");
  });
});

describe("live: women-focused verification", () => {
  it("needs a complete checklist with evidence, keeps the files private, and only an administrator verifies", async () => {
    const id = await createPublishedSpace(owner, { space_name: "Verification Hall" });
    await owner.client.from("space_women_features").update({ women_friendly: true, washroom_available: true }).eq("space_id", id);
    const { data: requestId, error } = await owner.client.rpc("start_verification_request", { p_space_id: id, p_claim: "women_friendly" });
    expect(error).toBeNull();
    expect((await owner.client.rpc("submit_verification_request", { p_request_id: requestId! })).error).not.toBeNull();

    const { data: items } = await owner.client.from("verification_checklist_items").select("*").eq("is_active", true).is("claim", null);
    const answers = items!.map((i) => ({ item_key: i.key, answer: "yes", details: "Checked and described for this automated test." }));
    expect((await owner.client.rpc("save_verification_answers", { p_request_id: requestId!, p_answers: answers })).error).toBeNull();
    const paths: string[] = [];
    for (const item of items!.filter((i) => i.evidence_required)) {
      const path = `${id}/${requestId}/${crypto.randomUUID()}.png`;
      expect((await owner.client.storage.from("verification-evidence").upload(path, TINY_PNG, { contentType: "image/png" })).error).toBeNull();
      const row = await owner.client
        .from("verification_evidence")
        .insert({ request_id: requestId!, item_key: item.key, storage_path: path, file_name: "washroom.png", mime_type: "image/png", size_bytes: TINY_PNG.length });
      expect(row.error).toBeNull();
      // Neither a public address nor another account can open it.
      expect((await fetch(`${SUPABASE_URL}/storage/v1/object/public/verification-evidence/${path}`)).ok).toBe(false);
      expect((await stranger.client.storage.from("verification-evidence").createSignedUrl(path, 60)).error).not.toBeNull();
      // Drafts are the provider's own: administrators see the file only once it is submitted.
      expect((await moderator.client.storage.from("verification-evidence").createSignedUrl(path, 60)).error).not.toBeNull();
      paths.push(path);
    }
    expect((await owner.client.rpc("submit_verification_request", { p_request_id: requestId! })).error).toBeNull();
    expect(paths.length).toBeGreaterThan(0);
    for (const path of paths) expect((await moderator.client.storage.from("verification-evidence").createSignedUrl(path, 60)).error).toBeNull();
    expect((await stranger.client.from("verification_requests").select("id").eq("id", requestId!)).data).toEqual([]);
    expect((await owner.client.rpc("decide_verification_request", { p_request_id: requestId!, p_decision: "verified" })).error).not.toBeNull();
    expect((await moderator.client.rpc("decide_verification_request", { p_request_id: requestId!, p_decision: "verified", p_valid_months: 6 })).error).toBeNull();
    const { data: found } = await anon.rpc("search_spaces", { p_query: "Verification Hall", p_verified: true });
    expect(found!.map((r) => r.id)).toContain(id);
    expect(await types(owner)).toContain("verification_approved");
  });
});

describe("live: reports, enquiries and restrictions", () => {
  it("keeps a report between the reporter and administrators", async () => {
    const id = await createPublishedSpace(owner, { space_name: "Reported Hall" });
    const { data: reportId, error } = await seeker.client.rpc("submit_report", {
      p_category: "misleading_listing",
      p_description: "The photos show a different building from the one described.",
      p_space_id: id,
    });
    expect(error).toBeNull();
    expect((await owner.client.from("reports").select("id").eq("id", reportId!)).data).toEqual([]);
    const update = await moderator.client.rpc("update_report", { p_report_id: reportId!, p_status: "resolved", p_resolution: "The provider replaced the photos.", p_note: "Internal: second complaint" });
    expect(update.error).toBeNull();
    expect((await seeker.client.from("report_notes").select("id")).data).toEqual([]);
    expect((await seeker.client.from("reports").select("status, resolution").eq("id", reportId!).single()).data).toEqual({ status: "resolved", resolution: "The provider replaced the photos." });
  });

  it("delivers a question and its reply", async () => {
    const id = await createPublishedSpace(owner, { space_name: "Question Hall" });
    const { data: enquiryId, error } = await seeker.client.rpc("send_enquiry", { p_space_id: id, p_message: "Is there parking near the entrance?" });
    expect(error).toBeNull();
    expect((await stranger.client.rpc("reply_to_enquiry", { p_enquiry_id: enquiryId!, p_reply: "Not my space" })).error).not.toBeNull();
    expect((await owner.client.rpc("reply_to_enquiry", { p_enquiry_id: enquiryId!, p_reply: "Yes, for ten scooters." })).error).toBeNull();
    expect(await types(seeker)).toContain("enquiry_answered");
  });

  it("stops a restricted account from changing anything until it is restored", async () => {
    const id = await createPublishedSpace(stranger, { space_name: "Restricted Hall" });
    expect((await owner.client.rpc("set_account_restriction", { p_user_id: stranger.id, p_restricted: true, p_reason: "Not an admin" })).error).not.toBeNull();
    expect((await moderator.client.rpc("set_account_restriction", { p_user_id: stranger.id, p_restricted: true, p_reason: "Automated test" })).error).toBeNull();
    expect((await anon.from("spaces").select("id").eq("id", id)).data).toEqual([]);
    const slot = { space_id: id, available_date: localDate(3), start_time: "10:00", end_time: "12:00" };
    expect((await stranger.client.from("space_availability").insert(slot)).error).not.toBeNull();
    expect((await moderator.client.rpc("set_account_restriction", { p_user_id: stranger.id, p_restricted: false })).error).toBeNull();
    expect((await stranger.client.from("space_availability").insert(slot)).error).toBeNull();
  });
});

describe("live: administration data", () => {
  it("is refused to everyone else", async () => {
    for (const client of [anon, owner.client]) {
      expect((await client.rpc("get_admin_statistics")).error).not.toBeNull();
      expect((await client.rpc("admin_search_users", {})).error).not.toBeNull();
    }
    expect((await owner.client.from("admin_audit_logs").select("id")).data).toEqual([]);
    expect((await moderator.client.rpc("get_admin_statistics")).error).toBeNull();
    const { data } = await moderator.client.from("admin_audit_logs").select("action").eq("admin_id", moderator.id);
    expect(data!.length).toBeGreaterThan(0);
    expect((await moderator.client.from("admin_audit_logs").update({ action: "x.y" }).eq("admin_id", moderator.id)).error).not.toBeNull();
  });
});
