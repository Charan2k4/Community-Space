import { expect, test } from "@playwright/test";
import { admin, localDate } from "../integration/live/helpers";
import { login, open, seedBookableSpace, users } from "./fixtures";

test("attendance recorded after a booking counts towards Community Impact; expected attendance does not", async ({ page }) => {
  const { owner, seeker, runId } = users();
  const spaceId = await seedBookableSpace(owner.id, `E2E Finished Hall ${runId}`);
  const impact = async () =>
    (await (await page.request.get("/api/v1/impact")).json()).data as { programmesHosted: number; peopleReached: number };

  // A booking cannot be created in the past. So: book the first hour of tomorrow in the
  // latest time zone on earth, then move this test hall to the earliest one (25 hours ahead).
  const check = async (step: PromiseLike<{ error: { message: string } | null }>) => {
    const { error } = await step;
    if (error) throw new Error(error.message);
  };
  const date = localDate(1, "Pacific/Pago_Pago");
  await check(admin.from("space_availability").delete().eq("space_id", spaceId));
  await check(admin.from("spaces").update({ timezone: "Pacific/Pago_Pago" }).eq("id", spaceId));
  await check(admin.from("space_availability").insert({ space_id: spaceId, available_date: date, start_time: "00:00", end_time: "02:00" }));
  const { data: booking, error } = await admin
    .from("bookings")
    .insert({
      space_id: spaceId, requester_id: seeker.id, booking_date: date, start_time: "00:00", end_time: "01:00",
      purpose: "workshop", activity_description: "Finished workshop for the automated test.", expected_attendees: 25,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  await check(admin.from("bookings").update({ status: "accepted" }).eq("id", booking.id));
  await check(admin.from("spaces").update({ timezone: "Pacific/Kiritimati" }).eq("id", spaceId));

  const before = await impact();
  await login(page, owner);
  await open(page, `/dashboard/bookings/${booking.id}`);
  await page.getByLabel("How many people attended?").fill("18");
  await page.getByRole("checkbox", { name: /This was a community programme/ }).check();
  await page.getByRole("button", { name: "Record attendance" }).click();
  await expect(page.getByRole("button", { name: "Correct attendance" })).toBeVisible();
  const after = await impact();
  expect(after.programmesHosted - before.programmesHosted).toBe(1);
  expect(after.peopleReached - before.peopleReached).toBe(18); // not the 25 expected

  await page.goto("/");
  await expect(page.getByRole("region", { name: "Community Impact" }).getByText("Community programmes hosted")).toBeVisible();
});
