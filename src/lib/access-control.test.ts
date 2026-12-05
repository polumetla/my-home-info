import assert from "node:assert/strict";
import test from "node:test";
import { hasMembershipAccess } from "./access-control";

test("only active residents and admins may access private resident content", () => {
  assert.equal(hasMembershipAccess({ role: "resident", status: "active" }), true);
  assert.equal(hasMembershipAccess({ role: "admin", status: "active" }), true);
  assert.equal(hasMembershipAccess({ role: "resident", status: "pending" }), false);
  assert.equal(hasMembershipAccess({ role: "resident", status: "suspended" }), false);
  assert.equal(hasMembershipAccess({ role: "resident", status: "revoked" }), false);
  assert.equal(hasMembershipAccess(null), false);
});

test("admin operations require an active admin membership", () => {
  assert.equal(
    hasMembershipAccess({ role: "admin", status: "active" }, "admin"),
    true,
  );
  assert.equal(
    hasMembershipAccess({ role: "resident", status: "active" }, "admin"),
    false,
  );
  assert.equal(
    hasMembershipAccess({ role: "admin", status: "suspended" }, "admin"),
    false,
  );
});
