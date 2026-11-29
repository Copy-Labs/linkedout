import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { internalMutation, mutation, query } from "./_generated/server";
import { assertAdminSession } from "./lib/auth";
import { noteNewCompany } from "./lib/stats";
import { adminArgs } from "./lib/validators";

export function normalize(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

function baseSlug(name: string): string {
  return normalize(name)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export const list = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("companies").order("desc").take(50);
  },
});

export const listAliases = query({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db.query("companyAliases").order("desc").take(200);
    const companies = await ctx.db.query("companies").collect();
    const names = new Map(companies.map((company) => [company._id, company.name]));
    return rows.map((row) => ({
      _id: row._id,
      alias: row.alias,
      companyId: row.companyId,
      companyName: names.get(row.companyId) ?? "Unknown company",
    }));
  },
});

export const bySlug = query({
  args: { slug: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("companies")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .unique();
  },
});

export const search = query({
  args: { term: v.string() },
  handler: async (ctx, args) => {
    const term = args.term.trim();
    if (!term) return [];
    return await ctx.db
      .query("companies")
      .withSearchIndex("search_name", (q) => q.search("name", term))
      .take(20);
  },
});

export const ensure = internalMutation({
  args: { name: v.string() },
  handler: async (ctx, args): Promise<Id<"companies">> => {
    const normalizedName = normalize(args.name);

    const byName = await ctx.db
      .query("companies")
      .withIndex("by_normalized", (q) => q.eq("normalizedName", normalizedName))
      .unique();
    if (byName) return byName._id;

    const byAlias = await ctx.db
      .query("companyAliases")
      .withIndex("by_alias", (q) => q.eq("alias", normalizedName))
      .unique();
    if (byAlias) return byAlias.companyId;

    const base = baseSlug(args.name) || "company";
    let slug = base;
    let suffix = 2;
    while (
      await ctx.db
        .query("companies")
        .withIndex("by_slug", (q) => q.eq("slug", slug))
        .unique()
    ) {
      slug = `${base}-${suffix++}`;
    }

    const companyId = await ctx.db.insert("companies", {
      name: args.name.trim(),
      normalizedName,
      slug,
    });
    await ctx.db.insert("companyAliases", {
      alias: normalizedName,
      companyId,
    });
    await noteNewCompany(ctx);
    return companyId;
  },
});

/** Curated alias, e.g. "acme inc" -> canonical Acme company. */
export const addAlias = mutation({
  args: {
    ...adminArgs,
    companyId: v.id("companies"),
    alias: v.string(),
  },
  handler: async (ctx, args) => {
    await assertAdminSession(args.adminToken);
    const company = await ctx.db.get(args.companyId);
    if (!company) throw new Error("Company not found.");

    const alias = normalize(args.alias);
    if (!alias) throw new Error("Alias cannot be empty.");

    const existing = await ctx.db
      .query("companyAliases")
      .withIndex("by_alias", (q) => q.eq("alias", alias))
      .unique();
    if (existing && existing.companyId !== args.companyId) {
      throw new Error("That alias already belongs to another company.");
    }
    if (!existing) {
      await ctx.db.insert("companyAliases", {
        alias,
        companyId: args.companyId,
      });
    }
    await ctx.db.insert("auditLog", {
      action: "company_alias_added",
      targetId: args.companyId,
      reason: `Alias added: ${alias}`,
      createdAt: Date.now(),
    });
    return args.companyId;
  },
});

/** Merge a duplicate company into a canonical one. */
export const merge = mutation({
  args: {
    ...adminArgs,
    sourceId: v.id("companies"),
    targetId: v.id("companies"),
  },
  handler: async (ctx, args) => {
    await assertAdminSession(args.adminToken);
    if (args.sourceId === args.targetId) {
      throw new Error("Source and target must be different companies.");
    }
    const source = await ctx.db.get(args.sourceId);
    const target = await ctx.db.get(args.targetId);
    if (!source || !target) throw new Error("Company not found.");

    let storiesMoved = 0;
    for (const story of await ctx.db
      .query("stories")
      .withIndex("by_company_status", (q) =>
        q.eq("companyId", args.sourceId),
      )
      .collect()) {
      await ctx.db.patch(story._id, {
        companyId: args.targetId,
        companyName: target.name,
        companySlug: target.slug,
      });
      storiesMoved++;
    }

    let aliasesMoved = 0;
    for (const row of await ctx.db
      .query("companyAliases")
      .withIndex("by_company", (q) => q.eq("companyId", args.sourceId))
      .collect()) {
      await ctx.db.patch(row._id, { companyId: args.targetId });
      aliasesMoved++;
    }
    const sourceNameAlias = await ctx.db
      .query("companyAliases")
      .withIndex("by_alias", (q) => q.eq("alias", source.normalizedName))
      .unique();
    if (sourceNameAlias) {
      await ctx.db.patch(sourceNameAlias._id, { companyId: args.targetId });
    } else {
      await ctx.db.insert("companyAliases", {
        alias: source.normalizedName,
        companyId: args.targetId,
      });
    }

    const sourceStats = await ctx.db
      .query("companyStats")
      .withIndex("by_company", (q) => q.eq("companyId", args.sourceId))
      .unique();
    const targetStats = await ctx.db
      .query("companyStats")
      .withIndex("by_company", (q) => q.eq("companyId", args.targetId))
      .unique();
    if (sourceStats) {
      const tagCounts = { ...(targetStats?.tagCounts ?? {}) };
      for (const [tag, count] of Object.entries(sourceStats.tagCounts)) {
        tagCounts[tag] = (tagCounts[tag] ?? 0) + count;
      }
      if (targetStats) {
        await ctx.db.patch(targetStats._id, {
          total: targetStats.total + sourceStats.total,
          weightedTotal: targetStats.weightedTotal + sourceStats.weightedTotal,
          meToo: targetStats.meToo + sourceStats.meToo,
          tagCounts,
        });
      } else {
        await ctx.db.insert("companyStats", {
          companyId: args.targetId,
          total: sourceStats.total,
          weightedTotal: sourceStats.weightedTotal,
          meToo: sourceStats.meToo,
          tagCounts,
        });
      }
      await ctx.db.delete(sourceStats._id);
    }

    const platform = await ctx.db
      .query("platformStats")
      .withIndex("by_key", (q) => q.eq("key", "main"))
      .unique();
    if (platform) {
      await ctx.db.patch(platform._id, {
        companies: Math.max(0, platform.companies - 1),
      });
    }

    await ctx.db.delete(args.sourceId);
    await ctx.db.insert("auditLog", {
      action: "companies_merged",
      targetId: args.targetId,
      reason: `${source.name} -> ${target.name} (${storiesMoved} stories)`,
      createdAt: Date.now(),
    });
    return { storiesMoved, aliasesMoved };
  },
});

/** One-off backfill of alias rows for existing companies. */
export const backfillAliases = internalMutation({
  args: {},
  handler: async (ctx) => {
    let added = 0;
    for (const company of await ctx.db.query("companies").collect()) {
      const existing = await ctx.db
        .query("companyAliases")
        .withIndex("by_alias", (q) => q.eq("alias", company.normalizedName))
        .unique();
      if (!existing) {
        await ctx.db.insert("companyAliases", {
          alias: company.normalizedName,
          companyId: company._id,
        });
        added++;
      }
    }
    return added;
  },
});

/** Removes companies that never received a story. */
export const deleteEmpty = mutation({
  args: adminArgs,
  handler: async (ctx, args) => {
    await assertAdminSession(args.adminToken);
    let removed = 0;

    for (const company of await ctx.db.query("companies").collect()) {
      const hasStory = await ctx.db
        .query("stories")
        .withIndex("by_company_status", (q) => q.eq("companyId", company._id))
        .first();
      if (hasStory) continue;

      const companyStats = await ctx.db
        .query("companyStats")
        .withIndex("by_company", (q) => q.eq("companyId", company._id))
        .unique();
      if (companyStats) await ctx.db.delete(companyStats._id);
      for (const alias of await ctx.db
        .query("companyAliases")
        .withIndex("by_company", (q) => q.eq("companyId", company._id))
        .collect()) {
        await ctx.db.delete(alias._id);
      }
      await ctx.db.delete(company._id);

      const platform = await ctx.db
        .query("platformStats")
        .withIndex("by_key", (q) => q.eq("key", "main"))
        .unique();
      if (platform) {
        await ctx.db.patch(platform._id, {
          companies: Math.max(0, platform.companies - 1),
        });
      }
      removed++;
    }

    if (removed > 0) {
      await ctx.db.insert("auditLog", {
        action: "empty_companies_deleted",
        targetId: "companies",
        reason: `${removed} empty company records removed`,
        createdAt: Date.now(),
      });
    }
    return removed;
  },
});
