/**
 * npm run test:live:cleanup
 * Deletes leftover accounts (and only their data) created by the live test
 * suite, identified by the `cs-live-test-` email prefix. Use it if a live test
 * run was interrupted before its own cleanup ran. Real users are never touched.
 */
import { admin, cleanupUsers, TEST_EMAIL_PREFIX } from "../tests/integration/live/helpers";

async function main() {
  const ids: string[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error(error.message);
    for (const u of data.users) if (u.email?.startsWith(TEST_EMAIL_PREFIX)) ids.push(u.id);
    if (data.users.length < 200) break;
  }
  await cleanupUsers(ids);
  console.log(`Removed ${ids.length} leftover live-test account(s).`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
