import { DatabaseSync } from "node:sqlite";

const db = new DatabaseSync("data/app.db");
db.exec("PRAGMA foreign_keys=ON");

const keep = db.prepare("select id from Platform where name = ?").get("Freelancer.com");
if (!keep) {
  db.close();
  throw new Error("Freelancer.com platform not found.");
}

db.exec("BEGIN");
try {
  db.prepare(`
    delete from Contract
    where proposalId in (
      select Proposal.id
      from Proposal
      join Job on Job.id = Proposal.jobId
      where Job.platformId != ?
    )
  `).run(keep.id);
  db.prepare(`
    delete from Proposal
    where jobId in (
      select id
      from Job
      where platformId != ?
    )
  `).run(keep.id);
  db.prepare("delete from Job where platformId != ?").run(keep.id);
  db.prepare("delete from Client where platformId != ?").run(keep.id);
  db.prepare("delete from Platform where id != ?").run(keep.id);
  db.exec("COMMIT");
} catch (error) {
  db.exec("ROLLBACK");
  db.close();
  throw error;
}

for (const table of ["Platform", "Client", "Job", "Proposal", "Contract", "TeamMember"]) {
  const count = db.prepare(`select count(*) as count from ${table}`).get().count;
  console.log(`${table}: ${count}`);
}
const platforms = db.prepare("select name from Platform order by name").all().map((row) => row.name);
console.log(`Platforms: ${platforms.join(", ")}`);
db.close();
