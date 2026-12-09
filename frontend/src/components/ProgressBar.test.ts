import { describe, expect, it } from "vitest";
import {
  ProgressBar,
  calculateProgressPercentage,
  getProgressColorClass,
} from "./ProgressBar";

// Minimal JSX element factory so ProgressBar can be rendered in unit tests
// without requiring a full DOM environment.
type VNode = {
  type: unknown;
  props: Record<string, unknown>;
  children: unknown[];
};

function createElement(
  type: unknown,
  props: Record<string, unknown> | null,
  ...children: unknown[]
): VNode {
  return { type, props: props ?? {}, children };
}

function findNode(
  node: unknown,
  predicate: (n: VNode) => boolean
): VNode | undefined {
  if (!node || typeof node !== "object") return undefined;
  const v = node as VNode;
  if (predicate(v)) return v;
  const kids = Array.isArray(v.children) ? v.children : [];
  for (const child of kids) {
    const found = findNode(child, predicate);
    if (found) return found;
  }
  return undefined;
}

describe("ProgressBar", () => {
  describe("calculateProgressPercentage", () => {
    it("calculates standard funding percentage", () => {
      expect(calculateProgressPercentage(250, 1000)).toBe(25);
      expect(calculateProgressPercentage(500, 1000)).toBe(50);
      expect(calculateProgressPercentage(750, 1000)).toBe(75);
    });

    it("clamps over-funded values to 100 and negative values to 0", () => {
      expect(calculateProgressPercentage(1500, 1000)).toBe(100);
      expect(calculateProgressPercentage(-50, 1000)).toBe(0);
    });

    it("returns 0 when target is zero or negative", () => {
      expect(calculateProgressPercentage(100, 0)).toBe(0);
      expect(calculateProgressPercentage(100, -500)).toBe(0);
    });
  });

  describe("getProgressColorClass", () => {
    it("returns red when percentage is strictly below 25%", () => {
      expect(getProgressColorClass(0)).toBe("bg-red-500");
      expect(getProgressColorClass(24.9)).toBe("bg-red-500");
    });

    it("returns yellow when percentage is >= 25% and < 50%", () => {
      expect(getProgressColorClass(25)).toBe("bg-yellow-500");
      expect(getProgressColorClass(49.9)).toBe("bg-yellow-500");
    });

    it("returns green when percentage is >= 50%", () => {
      expect(getProgressColorClass(50)).toBe("bg-green-500");
      expect(getProgressColorClass(100)).toBe("bg-green-500");
    });
  });

  describe("component accessibility and rendering", () => {
    it("renders role=progressbar, aria attributes, percentage text, and color class", () => {
      (globalThis as unknown as { React: { createElement: typeof createElement } }).React = {
        createElement,
      };

      const redTree = ProgressBar({ funded: 100, target: 1000 }) as unknown as VNode;
      const redBar = findNode(redTree, (n) => n.props?.role === "progressbar");
      expect(redBar).toBeDefined();
      expect(redBar?.props["aria-valuenow"]).toBe(10);
      expect(redBar?.props["aria-valuemin"]).toBe(0);
      expect(redBar?.props["aria-valuemax"]).toBe(100);
      expect(String(redBar?.props["aria-label"])).toContain("10%");
      const redFill = redBar?.children[0] as VNode;
      expect(String(redFill.props.className)).toContain("bg-red-500");

      const yellowTree = ProgressBar({ funded: 350, target: 1000 }) as unknown as VNode;
      const yellowBar = findNode(yellowTree, (n) => n.props?.role === "progressbar");
      const yellowFill = yellowBar?.children[0] as VNode;
      expect(String(yellowFill.props.className)).toContain("bg-yellow-500");

      const greenTree = ProgressBar({
        funded: 750,
        target: 1000,
        ariaLabel: "Custom crop funding",
      }) as unknown as VNode;
      const greenBar = findNode(greenTree, (n) => n.props?.role === "progressbar");
      expect(greenBar?.props["aria-label"]).toBe("Custom crop funding");
      expect(greenBar?.props["aria-valuenow"]).toBe(75);
      const greenFill = greenBar?.children[0] as VNode;
      expect(String(greenFill.props.className)).toContain("bg-green-500");
    });
  });
});
