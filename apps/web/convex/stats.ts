import { v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import { assertAdminSession } from "./lib/auth";
import {
  confidenceFor,
  confidenceMargin,
  consistencyLabel,
  hasEnoughReports,
  scoreIndex,
} from "./lib/scoring";
import { adminArgs } from "./lib/validators";

export const companyScorecard = query({
  args: { companyId: v.id("companies") },
  handler: async (ctx, args) => {
    const stats = await ctx.db
      .query("companyStats")
      .withIndex("by_company", (q) => q.eq("companyId", args.companyId))
      .unique();

    const total = stats?.total ?? 0;
    const sufficient = hasEnoughReports(total);
    const index = sufficient
      ? scoreIndex(
          stats?.factTotal ?? 0,
          stats?.subjectiveTotal ?? 0,
          total,
        )
      : 0;
    const tagCounts = stats?.tagCounts ?? {};
    const [primaryTag, primaryTagCount] =
      Object.entries(tagCounts).sort((a, b) => b[1] - a[1])[0] ?? [null, 0];

    return {
      total,
      tagCounts,
      toxicityIndex: index,
      factTotal: stats?.factTotal ?? 0,
      subjectiveTotal: stats?.subjectiveTotal ?? 0,
      confidence: confidenceFor(total),
      margin: confidenceMargin(total),
      consistency: consistencyLabel(total, primaryTagCount),
      primaryTag,
      primaryTagCount,
      lastReportAt: stats?.lastReportAt ?? null,
      sufficient,
    };
  },
});

export const homeStats = query({
  args: {},
  handler: async (ctx) => {
    const stats = await ctx.db
      .query("platformStats")
      .withIndex("by_key", (q) => q.eq("key", "main"))
      .unique();
    return {
      stories: stats?.stories ?? 0,
      companies: stats?.companies ?? 0,
      meToo: stats?.meToo ?? 0,
    };
  },
});

export const campaignStats = query({
  args: {},
  handler: async (ctx) => {
    const stats = await ctx.db
      .query("platformStats")
      .withIndex("by_key", (q) => q.eq("key", "main"))
      .unique();
    return {
      stories: stats?.stories ?? 0,
      companies: stats?.companies ?? 0,
      goal: 50,
    };
  },
});

export const history = query({
  args: { companyId: v.id("companies") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("companyScoreHistory")
      .withIndex("by_company", (q) => q.eq("companyId", args.companyId))
      .order("desc")
      .take(30);
  },
});

/** Cron: keep only recent score snapshots. */
export const pruneHistory = internalMutation({
  args: {},
  handler: async (ctx) => {
    const cutoff = Date.now() - 90 * 24 * 60 * 60 * 1000;
    const stale = await ctx.db
      .query("companyScoreHistory")
      .withIndex("by_recorded", (q) => q.lt("recordedAt", cutoff))
      .take(100);
    for (const entry of stale) await ctx.db.delete(entry._id);
    return stale.length;
  },
});

/** One-off migration to (re)build counters from existing documents. */
export const rebuild = mutation({
  args: adminArgs,
  handler: async (ctx, args) => {
    await assertAdminSession(args.adminToken);

    for (const doc of await ctx.db.query("companyStats").collect()) {
      await ctx.db.delete(doc._id);
    }
    for (const doc of await ctx.db.query("platformStats").collect()) {
      await ctx.db.delete(doc._id);
    }

    const tagDefinitions = await ctx.db.query("tagDefinitions").collect();
    const weights = new Map(tagDefinitions.map((tag) => [tag.key, tag.weight]));
    const credibility = new Map(
      tagDefinitions.map((tag) => [tag.key, tag.credibility ?? "subjective"]),
    );
    const companies = await ctx.db.query("companies").collect();

    const statsByCompany = new Map<
      string,
      {
        total: number;
        weightedTotal: number;
        factTotal: number;
        subjectiveTotal: number;
        tagCounts: Record<string, number>;
        meToo: number;
        lastReportAt: number | null;
      }
    >();
    for (const company of companies) {
      statsByCompany.set(company._id, {
        total: 0,
        weightedTotal: 0,
        factTotal: 0,
        subjectiveTotal: 0,
        tagCounts: {},
        meToo: 0,
        lastReportAt: null,
      });
    }

    let totalStories = 0;
    let totalMeToo = 0;
    for (const story of await ctx.db.query("stories").collect()) {
      const stats = statsByCompany.get(story.companyId);
      totalMeToo += story.meTooCount;
      if (stats) stats.meToo += story.meTooCount;
      if (story.status !== "approved" || story.duplicateOf) continue;
      totalStories++;
      if (!stats) continue;
      stats.total++;
      stats.lastReportAt = Math.max(stats.lastReportAt ?? 0, story._creationTime);
      for (const tag of story.tags) {
        const weight = weights.get(tag) ?? 1;
        stats.weightedTotal += weight;
        if (credibility.get(tag) === "fact") stats.factTotal += weight;
        else stats.subjectiveTotal += weight;
        stats.tagCounts[tag] = (stats.tagCounts[tag] ?? 0) + 1;
      }
    }

    for (const [companyId, stats] of statsByCompany) {
      await ctx.db.insert("companyStats", {
        companyId: companyId as (typeof companies)[number]["_id"],
        ...stats,
        lastReportAt: stats.lastReportAt ?? undefined,
      });
    }
    await ctx.db.insert("platformStats", {
      key: "main",
      stories: totalStories,
      companies: companies.length,
      meToo: totalMeToo,
    });
    await ctx.db.insert("auditLog", {
      action: "stats_rebuilt",
      targetId: "platform",
      reason: "Counters rebuilt from existing documents",
      createdAt: Date.now(),
    });
    return { companies: companies.length, stories: totalStories, meToo: totalMeToo };
  },
});
