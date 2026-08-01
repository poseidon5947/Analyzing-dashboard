import { describe, expect, it } from "vitest";
import { parseFreelancerProjectUrl } from "@/lib/freelancer-url";

describe("parseFreelancerProjectUrl", () => {
  it("extracts a project id and title from Freelancer.com project URLs", () => {
    const parsed = parseFreelancerProjectUrl("https://www.freelancer.com/projects/react-js/Build-dashboard-123456");
    expect(parsed.projectId).toBe("123456");
    expect(parsed.title).toBe("Build Dashboard");
    expect(parsed.canonicalUrl).toBe("https://www.freelancer.com/projects/react-js/Build-dashboard-123456");
  });

  it("rejects non-Freelancer.com URLs", () => {
    expect(() => parseFreelancerProjectUrl("https://example.com/projects/123")).toThrow("Only Freelancer.com");
  });
});
