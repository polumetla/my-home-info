import assert from "node:assert/strict";
import test from "node:test";
import { toPublicSearchPayload } from "./public-search-data";

test("public search returns public resources only, never private document metadata", () => {
  const publicData = {
    homes: [{ id: "home-1" }],
    utilities: [{ category: "Water" }],
    schools: [{ name: "Local school" }],
    documents: [{ title: "Financial report", object_path: "private/report.pdf" }],
  };

  const payload = toPublicSearchPayload(publicData);

  assert.deepEqual(payload, {
    homes: publicData.homes,
    utilities: publicData.utilities,
    schools: publicData.schools,
  });
  assert.equal("documents" in payload, false);
});
