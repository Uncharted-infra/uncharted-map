import assert from "node:assert/strict";
import test from "node:test";
import { canPreviewRoute, DASHBOARD_LINKS, parseRolePreview, ROLE_HOME, type DashboardRole } from "./dashboard-roles";
import { getOperationsFixture, nextPickupStatus } from "./role-operations";

test("each role lands on its permitted workspace", () => {
  for (const role of ["owner", "manager", "staff"] as const) {
    assert.equal(canPreviewRoute(role, ROLE_HOME[role]), true);
    assert.equal(canPreviewRoute(role, "/dashboard/account"), true);
  }
  assert.equal(ROLE_HOME.manager, "/dashboard/operations");
  assert.equal(ROLE_HOME.staff, "/dashboard/pickup");
});

test("owner navigation opens Shop log first and retains a separate private overview", () => {
  const ownerLinks = DASHBOARD_LINKS.filter(link => (link.roles as DashboardRole[]).includes("owner"));
  assert.equal(ownerLinks[0].href, ROLE_HOME.owner);
  assert.equal(ownerLinks[0].label, "Shop log");
  assert.ok(ownerLinks.some(link => link.href === "/dashboard/overview" && link.label === "Overview"));
  for (const role of ["manager", "staff"] as const) {
    for (const link of [ownerLinks[0], ownerLinks.find(link => link.href === "/dashboard/overview")!]) {
      assert.equal((link.roles as DashboardRole[]).includes(role), false);
      assert.equal(canPreviewRoute(role, link.href), false);
    }
  }
});

test("manager and staff direct URLs do not inherit owner or unknown sections", () => {
  const privateRoutes = ["/dashboard", "/dashboard/insights", "/dashboard/settings", "/dashboard/settings/team", "/dashboard/finance", "/dashboard/agent", "/dashboard/admin", "/dashboard/reports", "/dashboard/reports/financial", "/dashboard/unknown"];
  for (const role of ["manager", "staff"] as const) {
    for (const route of privateRoutes) assert.equal(canPreviewRoute(role, route), false, `${role}: ${route}`);
  }
  for (const route of ["/dashboard/orders", "/dashboard/menu", "/dashboard/inventory", "/dashboard/operations/reports", "/dashboard/operations"]) {
    assert.equal(canPreviewRoute("staff", route), false, route);
    assert.equal(canPreviewRoute("manager", route), true, route);
  }
  assert.equal(canPreviewRoute("staff", "/dashboard/pickup-other"), false);
  assert.equal(canPreviewRoute("staff", "/dashboard/pickup/1042"), true);
});

test("every visible navigation item agrees with the preview route policy", () => {
  for (const role of ["owner", "manager", "staff"] as const) {
    for (const link of DASHBOARD_LINKS) {
      if ((link.roles as DashboardRole[]).includes(role)) assert.equal(canPreviewRoute(role, link.href), true);
    }
  }
});

test("stored role previews handle refresh, expired access and malformed values", () => {
  assert.deepEqual(parseRolePreview("staff:revoked"), { role: "staff", access: "revoked" });
  assert.deepEqual(parseRolePreview("manager:expired"), { role: "manager", access: "expired" });
  assert.deepEqual(parseRolePreview(null), { role: "owner", access: "active" });
  assert.deepEqual(parseRolePreview("admin:bogus"), { role: "owner", access: "active" });
});

test("manager operations serialize counts and stock but not financial fields", () => {
  const operations = getOperationsFixture();
  assert.equal(operations.ready + operations.preparing + operations.pickedUp, operations.orders.length);
  assert.ok(operations.itemVolumes.every(item => item.units > 0));
  assert.doesNotMatch(JSON.stringify(operations), /revenue|margin|payout|price|cost|cents|\$/i);
});

test("pickup transitions stop at handoff and never mutate the source fixture", () => {
  assert.equal(nextPickupStatus("Preparing"), "Ready");
  assert.equal(nextPickupStatus("Ready"), "Picked up");
  assert.equal(nextPickupStatus("Picked up"), null);
  const initial = getOperationsFixture();
  const edited = structuredClone(initial);
  edited.orders[0].status = "Picked up";
  assert.equal(getOperationsFixture().orders[0].status, "Ready");
});
