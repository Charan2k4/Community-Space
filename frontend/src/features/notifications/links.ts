import { ROUTES } from "@/lib/navigation";

/**
 * Where a notification leads on the web. The database stores only what it is
 * about (entity + audience), so another client can map it to its own screens.
 */
export function notificationHref(n: { entity_type: string; entity_id: string | null; audience: string }): string {
  const id = n.entity_id;
  if (!id) return ROUTES.notifications;
  const admin = n.audience === "admin";
  switch (n.entity_type) {
    case "booking":
      return `${n.audience === "manager" ? ROUTES.bookingRequests : ROUTES.myRequests}/${id}`;
    case "space":
      return `${admin ? ROUTES.adminListings : ROUTES.mySpaces}/${id}`;
    case "verification":
      return admin ? `${ROUTES.adminVerifications}/${id}` : `/dashboard/verifications/${id}`;
    case "report":
      return admin ? `${ROUTES.adminReports}/${id}` : `${ROUTES.reports}/${id}`;
    case "organization":
      return `${admin ? ROUTES.adminOrganisations : ROUTES.organisations}/${id}`;
    case "enquiry":
      return n.audience === "manager" ? ROUTES.enquiries : `${ROUTES.enquiries}?view=sent`;
    default:
      return ROUTES.notifications;
  }
}
