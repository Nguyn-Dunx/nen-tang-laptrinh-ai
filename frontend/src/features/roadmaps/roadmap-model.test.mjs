import assert from "node:assert/strict";
import { test } from "node:test";
import { edgeError, moveNode, parseRoadmap } from "./roadmap-model.ts";

const plan = {
  version: 1,
  title: "Lộ trình Web",
  nodes: [
    {
      id: "logic",
      level: "Beginner",
      title: "Tư duy",
      description: "",
      courseSlug: "",
    },
    {
      id: "web",
      level: "Foundation",
      title: "Web",
      description: "",
      courseSlug: "",
    },
    {
      id: "app",
      level: "Intermediate",
      title: "Ứng dụng",
      description: "",
      courseSlug: "",
    },
  ],
  edges: [
    { from: "logic", to: "web" },
    { from: "web", to: "app" },
  ],
};

test("roadmap plans round-trip, rejecting invalid, duplicate and cyclic prerequisite edges", () => {
  assert.deepEqual(parseRoadmap(JSON.stringify(plan)), plan);
  assert.match(edgeError(plan, { from: "app", to: "logic" }), /vòng lặp/);
  assert.match(edgeError(plan, { from: "logic", to: "web" }), /đã được nối/);
  assert.match(edgeError(plan, { from: "logic", to: "missing" }), /hai nút/);
  assert.throws(
    () =>
      parseRoadmap(
        JSON.stringify({
          ...plan,
          edges: [...plan.edges, { from: "app", to: "logic" }],
        }),
      ),
    /vòng lặp/,
  );
});

test("moving a node changes its stage and position while keeping its ID and edges", () => {
  const moved = moveNode(plan, "app", "Foundation", "web");
  assert.deepEqual(
    moved.nodes.map(({ id }) => id),
    ["logic", "app", "web"],
  );
  assert.equal(moved.nodes[1].level, "Foundation");
  assert.strictEqual(moved.edges, plan.edges);
  assert.equal(plan.nodes[2].level, "Intermediate");
});

test("durationMinutes round-trips cleanly and rejects out-of-range or non-integer values", () => {
  const withDuration = {
    ...plan,
    nodes: [
      { ...plan.nodes[0], durationMinutes: 1 },
      { ...plan.nodes[1], durationMinutes: 45 },
      { ...plan.nodes[2], durationMinutes: 6000 },
    ],
  };
  assert.deepEqual(parseRoadmap(JSON.stringify(withDuration)), withDuration);

  const withNullDuration = {
    ...plan,
    nodes: [
      { ...plan.nodes[0], durationMinutes: null },
      plan.nodes[1],
      plan.nodes[2],
    ],
  };
  assert.deepEqual(parseRoadmap(JSON.stringify(withNullDuration)), plan);

  for (const bad of [0, -10, 6001, 45.5, "45"]) {
    assert.throws(
      () =>
        parseRoadmap(
          JSON.stringify({
            ...plan,
            nodes: [
              { ...plan.nodes[0], durationMinutes: bad },
              plan.nodes[1],
              plan.nodes[2],
            ],
          }),
        ),
      /không hợp lệ/,
    );
  }
});
