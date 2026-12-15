import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "../src/generated/prisma/client";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL environment variable is required to seed.");
}

const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const WELCOME_DOC_ID = "dogollab-welcome-doc";

const WELCOME_CONTENT = `
<h1>Welcome to Dogollab</h1>
<p>Dogollab is a lightweight collaborative document editor powered by <strong>Next.js</strong>, <strong>Tiptap</strong>, and <strong>Lakebase Postgres on Neon</strong>.</p>
<h2>What you can test right now</h2>
<ul>
  <li><strong>Switch active users</strong> in the top navbar (Alice, Bob, or Charlie) to see how owned and shared permissions work.</li>
  <li><strong>Edit with debounced autosave</strong> — changes save automatically after 800ms.</li>
  <li><strong>Import files</strong> from <code>.txt</code>, <code>.md</code>, or <code>.docx</code> directly from the dashboard.</li>
  <li><strong>Manage collaborators</strong> from the Share modal as the document owner.</li>
</ul>
<p>This document is owned by <strong>Alice</strong> and shared with <strong>Bob</strong> as an Editor.</p>
`.trim();

async function main() {
  const alice = await prisma.user.upsert({
    where: { email: "alice@ajaia.dev" },
    update: { name: "Alice" },
    create: {
      name: "Alice",
      email: "alice@ajaia.dev",
    },
  });

  const bob = await prisma.user.upsert({
    where: { email: "bob@ajaia.dev" },
    update: { name: "Bob" },
    create: {
      name: "Bob",
      email: "bob@ajaia.dev",
    },
  });

  const charlie = await prisma.user.upsert({
    where: { email: "charlie@ajaia.dev" },
    update: { name: "Charlie" },
    create: {
      name: "Charlie",
      email: "charlie@ajaia.dev",
    },
  });

  const welcomeDoc = await prisma.document.upsert({
    where: { id: WELCOME_DOC_ID },
    update: {
      ownerId: alice.id,
    },
    create: {
      id: WELCOME_DOC_ID,
      title: "Welcome to Dogollab",
      content: WELCOME_CONTENT,
      ownerId: alice.id,
    },
  });

  await prisma.documentShare.upsert({
    where: {
      documentId_userId: {
        documentId: welcomeDoc.id,
        userId: bob.id,
      },
    },
    update: {
      role: "EDITOR",
    },
    create: {
      documentId: welcomeDoc.id,
      userId: bob.id,
      role: "EDITOR",
    },
  });

  console.log("Seeded users:", {
    alice: alice.email,
    bob: bob.email,
    charlie: charlie.email,
  });
  console.log("Seeded welcome document:", welcomeDoc.id, "shared with Bob");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
