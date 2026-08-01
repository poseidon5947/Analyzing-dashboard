export type FreelancerProjectUrlInfo = {
  canonicalUrl: string;
  projectId: string | null;
  title: string;
};

function titleFromSlug(slug: string | null, projectId: string | null) {
  if (!slug) return projectId ? `Freelancer.com project ${projectId}` : "Freelancer.com project";
  const words = slug
    .replace(/\.[a-z0-9]+$/i, "")
    .split(/[-_]+/)
    .filter((part) => part && !/^\d+$/.test(part));
  const title = words.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
  return title || (projectId ? `Freelancer.com project ${projectId}` : "Freelancer.com project");
}

export function parseFreelancerProjectUrl(value: string): FreelancerProjectUrlInfo {
  const url = new URL(value.trim());
  const hostname = url.hostname.replace(/^www\./, "").toLowerCase();
  if (hostname !== "freelancer.com") {
    throw new Error("Only Freelancer.com project URLs are supported.");
  }
  const parts = url.pathname.split("/").filter(Boolean);
  const slug = [...parts].reverse().find((part) => !/^\d+$/.test(part) && part.toLowerCase() !== "projects") ?? null;
  const projectId = parts.find((part) => /^\d+$/.test(part)) ?? slug?.match(/(?:^|-)(\d{4,})(?:\D*)$/)?.[1] ?? null;
  url.hash = "";
  return {
    canonicalUrl: url.toString(),
    projectId,
    title: titleFromSlug(slug, projectId)
  };
}
